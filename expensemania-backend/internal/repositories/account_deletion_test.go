package repositories

import (
	"context"
	"testing"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo/integration/mtest"
)

func TestAccountDeletionTransaction(t *testing.T) {
	mt := mtest.New(t, mtest.NewOptions().ClientType(mtest.Mock))
	mt.Run("all-collections-owner-scoped-and-committed", func(mt *mtest.T) {
		user := primitive.NewObjectID()
		hash := "test-only-hash"
		for i := 0; i <= len(accountOwnedCollections); i++ {
			mt.AddMockResponses(mtest.CreateSuccessResponse(bson.E{Key: "n", Value: 1}))
		}
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		repo := NewUserRepository(mt.DB)
		if err := repo.DeleteAccount(ctx, user, hash); err != nil {
			mt.Fatal(err)
		}
		seen := make(map[string]bool)
		committed := false
		for _, ev := range mt.GetAllStartedEvents() {
			switch ev.CommandName {
			case "delete":
				collection := ev.Command.Lookup("delete").StringValue()
				deletes, err := ev.Command.Lookup("deletes").Array().Values()
				if err != nil || len(deletes) != 1 {
					mt.Fatalf("malformed delete command: %v", err)
				}
				filter := deletes[0].Document().Lookup("q").Document()
				ownerField := "userId"
				if collection == "users" {
					ownerField = "_id"
					if filter.Lookup("passwordHash").StringValue() != hash {
						mt.Fatal("password confirmation not guarded")
					}
				}
				if got := filter.Lookup(ownerField).ObjectID(); got != user {
					mt.Fatalf("delete targets wrong owner: %s", got.Hex())
				}
				if _, err := ev.Command.LookupErr("txnNumber"); err != nil {
					mt.Fatal("delete outside transaction")
				}
				if autocommit, ok := ev.Command.Lookup("autocommit").BooleanOK(); !ok || autocommit {
					mt.Fatal("delete was not in explicit transaction")
				}
				seen[collection] = true
			case "commitTransaction":
				committed = true
			}
		}
		if !committed || !seen["users"] {
			mt.Fatal("missing account deletion or commit")
		}
		for _, collection := range accountOwnedCollections {
			if !seen[collection] {
				mt.Errorf("missing collection %s", collection)
			}
		}
	})
	mt.Run("failed-child-delete-aborts-not-commits", func(mt *mtest.T) {
		mt.AddMockResponses(
			mtest.CreateSuccessResponse(bson.E{Key: "n", Value: 1}),
			mtest.CreateCommandErrorResponse(mtest.CommandError{Code: 123, Message: "test child delete failure"}),
			mtest.CreateSuccessResponse(),
		)
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := NewUserRepository(mt.DB).DeleteAccount(ctx, primitive.NewObjectID(), "test-hash"); err == nil {
			mt.Fatal("reported success after child delete failed")
		}
		aborted := false
		for _, ev := range mt.GetAllStartedEvents() {
			if ev.CommandName == "commitTransaction" {
				mt.Fatal("committed partial account deletion")
			}
			if ev.CommandName == "abortTransaction" {
				aborted = true
			}
		}
		if !aborted {
			mt.Fatal("missing transaction abort")
		}
	})
}
