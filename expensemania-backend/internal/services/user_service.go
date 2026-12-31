package services

import (
	"context"
	"errors"
	"net/url"
	"strings"
	"time"

	"expensemania-backend/internal/models"
	"expensemania-backend/internal/types"
	"expensemania-backend/internal/utils"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

type UserService struct {
	users userAccountRepository
}

type userAccountRepository interface {
	FindByID(context.Context, primitive.ObjectID) (models.User, error)
	UpdateProfile(context.Context, primitive.ObjectID, bson.M) (models.User, error)
	DeleteAccount(context.Context, primitive.ObjectID, string) error
}

func NewUserService(users userAccountRepository) *UserService {
	return &UserService{users: users}
}

func (s *UserService) GetProfile(ctx context.Context, userID primitive.ObjectID) (types.UserResponse, error) {
	user, err := s.users.FindByID(ctx, userID)
	if err != nil {
		if errors.Is(err, mongo.ErrNoDocuments) {
			return types.UserResponse{}, utils.NotFound("User")
		}
		return types.UserResponse{}, err
	}
	return types.NewUserResponse(user), nil
}

func (s *UserService) UpdateProfile(ctx context.Context, userID primitive.ObjectID, req types.UpdateProfileRequest) (types.UserResponse, error) {
	update := bson.M{}
	if req.Username != "" {
		update["username"] = strings.TrimSpace(req.Username)
	}
	if req.Name != "" {
		update["username"] = strings.TrimSpace(req.Name)
	}
	if req.Avatar != nil {
		avatar := strings.TrimSpace(*req.Avatar)
		if avatar != "" {
			parsed, err := url.Parse(avatar)
			if err != nil || parsed.Scheme != "https" || parsed.Hostname() == "" || parsed.User != nil {
				return types.UserResponse{}, utils.BadRequest("Profile picture must be an HTTPS URL", nil)
			}
		}
		update["avatar"] = avatar
	}
	if req.CurrencyPreference != "" {
		currency := strings.ToUpper(strings.TrimSpace(req.CurrencyPreference))
		if err := utils.ValidateCurrency(currency); err != nil {
			return types.UserResponse{}, utils.BadRequest(err.Error(), nil)
		}
		update["currencyPreference"] = currency
	}
	if req.Timezone != "" {
		timezone := strings.TrimSpace(req.Timezone)
		if _, err := time.LoadLocation(timezone); err != nil || timezone == "Local" {
			return types.UserResponse{}, utils.BadRequest("Invalid timezone", nil)
		}
		update["timezone"] = timezone
	}
	if req.ThemePreference != "" {
		update["themePreference"] = strings.TrimSpace(req.ThemePreference)
	}
	if len(update) == 0 {
		return s.GetProfile(ctx, userID)
	}
	user, err := s.users.UpdateProfile(ctx, userID, update)
	if err != nil {
		if errors.Is(err, mongo.ErrNoDocuments) {
			return types.UserResponse{}, utils.NotFound("User")
		}
		return types.UserResponse{}, err
	}
	return types.NewUserResponse(user), nil
}

func (s *UserService) DeleteAccount(ctx context.Context, userID primitive.ObjectID, password string) error {
	user, err := s.users.FindByID(ctx, userID)
	if err != nil {
		if errors.Is(err, mongo.ErrNoDocuments) {
			return utils.Unauthorized("Account no longer exists")
		}
		return err
	}
	if !utils.ComparePassword(user.PasswordHash, password) {
		// Incorrect confirmation is not an expired access token (and should
		// not trigger a frontend refresh-token retry).
		return utils.Forbidden("Incorrect password")
	}
	if err := s.users.DeleteAccount(ctx, userID, user.PasswordHash); err != nil {
		if errors.Is(err, mongo.ErrNoDocuments) {
			return utils.Conflict("Account changed; confirm your password again")
		}
		var commandErr mongo.CommandError
		if errors.As(err, &commandErr) && commandErr.Code == 20 {
			return utils.NewAppError(503, "TRANSACTIONS_REQUIRED", "Account deletion needs a transaction-capable database. No account data was deleted.", nil)
		}
		// Don't claim rollback on an unknown commit outcome.
		return utils.NewAppError(503, "ACCOUNT_DELETION_UNCONFIRMED", "Account deletion could not be confirmed. Please try again or contact support.", nil)
	}
	return nil
}
