package utils

import (
	"testing"
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

func TestPasswordVersionToken(t *testing.T) {
	maker := NewTokenMaker("test-access-only-secret", "test-refresh-only-secret", time.Minute, time.Hour)
	pair, err := maker.CreatePair(primitive.NewObjectID(), "unit-test@example.invalid", 3)
	if err != nil {
		t.Fatal(err)
	}
	access, err := maker.ValidateAccess(pair.AccessToken)
	if err != nil || access.PasswordVersion != 3 {
		t.Fatalf("invalid access claims: %+v, %v", access, err)
	}
	refresh, err := maker.ValidateRefresh(pair.RefreshToken)
	if err != nil || refresh.PasswordVersion != 3 {
		t.Fatalf("invalid refresh claims: %+v, %v", refresh, err)
	}
}
