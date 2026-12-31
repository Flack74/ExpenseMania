package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"

	"expensemania-backend/internal/config"
	appmiddleware "expensemania-backend/internal/middleware"
	"expensemania-backend/internal/models"
	"expensemania-backend/internal/services"
	"expensemania-backend/internal/utils"
	"expensemania-backend/internal/validators"

	"github.com/gofiber/fiber/v2"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

type fakeAccountRepo struct {
	users   map[primitive.ObjectID]models.User
	deleted []primitive.ObjectID
	fail    error
}

func (r *fakeAccountRepo) FindByID(_ context.Context, id primitive.ObjectID) (models.User, error) {
	u, ok := r.users[id]
	if !ok {
		return models.User{}, mongo.ErrNoDocuments
	}
	return u, nil
}

func (r *fakeAccountRepo) UpdateProfile(_ context.Context, id primitive.ObjectID, _ bson.M) (models.User, error) {
	return r.FindByID(context.Background(), id)
}

func (r *fakeAccountRepo) DeleteAccount(_ context.Context, id primitive.ObjectID, expectedHash string) error {
	if r.fail != nil {
		return r.fail
	}
	u, ok := r.users[id]
	if !ok || u.PasswordHash != expectedHash {
		return mongo.ErrNoDocuments
	}
	r.deleted = append(r.deleted, id)
	delete(r.users, id)
	return nil
}

func TestAccountDeletionHandler(t *testing.T) {
	password := "test-password-only"
	hash, err := utils.HashPassword(password)
	if err != nil {
		t.Fatal(err)
	}
	a, b := primitive.NewObjectID(), primitive.NewObjectID()
	for _, tc := range []struct {
		name   string
		body   string
		fail   error
		want   int
		delete bool
	}{
		{"wrong-password", `{"password":"wrong"}`, nil, 403, false},
		{"missing-password", `{}`, nil, 400, false},
		{"standalone", `{"password":"test-password-only"}`, mongo.CommandError{Code: 20}, 503, false},
		{"unknown-failure", `{"password":"test-password-only"}`, errors.New("simulated failure"), 503, false},
		{"confirm", `{"password":"test-password-only","userId":"` + b.Hex() + `"}`, nil, 200, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := &fakeAccountRepo{
				users: map[primitive.ObjectID]models.User{
					a: {ID: a, PasswordHash: hash},
					b: {ID: b, PasswordHash: hash},
				},
				fail: tc.fail,
			}
			h := NewUserHandler(services.NewUserService(r), validators.New(), config.Config{CookieSecure: true})
			app := fiber.New(fiber.Config{ErrorHandler: utils.ErrorHandler})
			app.Delete("/api/v1/user/account", func(c *fiber.Ctx) error {
				c.Locals(appmiddleware.CurrentUserIDKey, a)
				return h.DeleteAccount(c)
			})
			req := httptest.NewRequest("DELETE", "/api/v1/user/account", strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			res, err := app.Test(req)
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			if res.StatusCode != tc.want {
				t.Errorf("status = %d, want %d", res.StatusCode, tc.want)
			}
			if _, exists := r.users[b]; !exists {
				t.Fatal("another user's account was deleted")
			}
			_, exists := r.users[a]
			if exists == tc.delete {
				t.Errorf("requesting account exists = %v", exists)
			}
			if tc.delete {
				var body map[string]any
				if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
					t.Fatal(err)
				}
				if body["deleted"] != true {
					t.Errorf("body = %v", body)
				}
				if len(r.deleted) != 1 || r.deleted[0] != a {
					t.Errorf("deleted accounts = %v", r.deleted)
				}
				if len(res.Cookies()) != 2 {
					t.Errorf("expected two expired auth cookies")
				}
			} else if len(r.deleted) != 0 || len(res.Cookies()) != 0 {
				t.Errorf("failure mutated state or cookies")
			}
		})
	}
}
