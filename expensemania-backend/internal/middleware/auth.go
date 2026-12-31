package middleware

import (
	"context"
	"errors"
	"strings"

	"expensemania-backend/internal/models"

	"expensemania-backend/internal/utils"

	"github.com/gofiber/fiber/v2"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

const (
	CurrentUserIDKey = "userID"
	CurrentEmailKey  = "email"
)

type accountLookup interface {
	FindByID(context.Context, primitive.ObjectID) (models.User, error)
}

func Auth(tokens utils.TokenMaker, users accountLookup) fiber.Handler {
	return func(c *fiber.Ctx) error {
		token := bearerToken(c.Get(fiber.HeaderAuthorization))
		if token == "" {
			token = c.Cookies("access_token")
		}
		if token == "" {
			return utils.Unauthorized("Missing authorization token")
		}
		claims, err := tokens.ValidateAccess(token)
		if err != nil {
			return utils.Unauthorized("Invalid or expired token")
		}
		userID, err := primitive.ObjectIDFromHex(claims.UserID)
		if err != nil {
			return utils.Unauthorized("Invalid token subject")
		}
		exclusive := c.Method() == fiber.MethodDelete && strings.EqualFold(strings.TrimRight(c.Path(), "/"), "/api/v1/user/account")
		unlock := utils.LockAccount(userID, exclusive)
		defer unlock()
		// Signed access tokens must cease to authorize actions as soon as
		// the account is removed, rather than live for the rest of their TTL.
		user, err := users.FindByID(c.UserContext(), userID)
		if err != nil {
			if errors.Is(err, mongo.ErrNoDocuments) {
				return utils.Unauthorized("Account no longer exists")
			}
			return err
		}
		if claims.PasswordVersion != user.PasswordVersion {
			return utils.Unauthorized("Session expired; sign in again")
		}
		c.Locals(CurrentUserIDKey, userID)
		c.Locals(CurrentEmailKey, claims.Email)
		return c.Next()
	}
}

func UserID(c *fiber.Ctx) (primitive.ObjectID, error) {
	value := c.Locals(CurrentUserIDKey)
	userID, ok := value.(primitive.ObjectID)
	if !ok || userID.IsZero() {
		return primitive.NilObjectID, utils.Unauthorized("Unauthorized")
	}
	return userID, nil
}

func bearerToken(header string) string {
	if header == "" {
		return ""
	}
	parts := strings.SplitN(header, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return ""
	}
	return strings.TrimSpace(parts[1])
}
