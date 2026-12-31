package mailer

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"expensemania-backend/internal/config"
)

func TestBrevoResetDelivery(t *testing.T) {
	const testKey = "fake-only-api-key"
	const resetURL = "https://app.example.invalid/reset-password?token=fake-only-reset-token"
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/v3/smtp/email" {
			t.Error("unexpected Brevo request path or method")
		}
		if r.Header.Get("api-key") != testKey || r.Header.Get("Content-Type") != "application/json" || r.Header.Get("Accept") != "application/json" {
			t.Error("missing expected request headers")
		}
		var body struct {
			Sender      struct{ Email, Name string }
			To          []struct{ Email, Name string }
			Subject     string
			HTMLContent string
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error("invalid JSON message")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if body.Sender.Email != "no-reply@example.invalid" || body.Sender.Name != "ExpenseMania" || len(body.To) != 1 || body.To[0].Email != "reader@example.invalid" {
			t.Error("incorrect sender or recipient")
		}
		if body.Subject != "Reset your ExpenseMania password" || !strings.Contains(body.HTMLContent, resetURL) {
			t.Error("missing reset instructions or link")
		}
		w.WriteHeader(http.StatusCreated)
		_, _ = w.Write([]byte(`{"messageId":"fake-only-message-id"}`))
	}))
	defer server.Close()
	m := New(config.Config{BrevoAPIKey: testKey, MailFrom: "ExpenseMania <no-reply@example.invalid>"})
	m.brevoEndpoint = server.URL + "/v3/smtp/email"
	m.httpClient = server.Client()
	if !m.Configured() {
		t.Fatal("Brevo transport not configured")
	}
	if err := m.SendPasswordReset("reader@example.invalid", resetURL); err != nil {
		t.Fatal("fake delivery unexpectedly failed")
	}
}

func TestBrevoFailureDoesNotExposeProviderBody(t *testing.T) {
	for _, status := range []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusTooManyRequests, http.StatusInternalServerError} {
		t.Run(http.StatusText(status), func(t *testing.T) {
			server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(status)
				_, _ = w.Write([]byte("fake-sensitive-echo-key-or-reset-token"))
			}))
			defer server.Close()
			m := New(config.Config{BrevoAPIKey: "fake-key", SMTPFrom: "fallback@example.invalid"})
			m.brevoEndpoint = server.URL
			m.httpClient = server.Client()
			if !m.Configured() {
				t.Fatal("SMTP_FROM fallback did not configure Brevo")
			}
			err := m.SendPasswordReset("reader@example.invalid", "https://app.example.invalid/reset-password?token=fake-token")
			if err == nil || err.Error() != "password reset email delivery failed" {
				t.Fatal("expected generic delivery failure")
			}
		})
	}
}

func TestConfiguredTransport(t *testing.T) {
	for _, tc := range []struct {
		cfg  config.Config
		want bool
	}{
		{config.Config{}, false},
		{config.Config{BrevoAPIKey: "fake", MailFrom: "invalid"}, false},
		{config.Config{BrevoAPIKey: "fake", MailFrom: "sender@example.invalid"}, true},
		{config.Config{BrevoAPIKey: "fake", SMTPFrom: "sender@example.invalid"}, true},
		{config.Config{SMTPHost: "localhost", SMTPPort: 1025, SMTPFrom: "sender@example.invalid"}, true},
		{config.Config{SMTPHost: "localhost", SMTPPort: 1025, SMTPFrom: "invalid"}, false},
	} {
		if got := New(tc.cfg).Configured(); got != tc.want {
			t.Errorf("transport capability = %v, want %v", got, tc.want)
		}
	}
}

func TestBrevoDoesNotFollowRedirects(t *testing.T) {
	targetCalls := 0
	target := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		targetCalls++
		w.WriteHeader(http.StatusCreated)
	}))
	defer target.Close()
	redirect := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Location", target.URL)
		w.WriteHeader(http.StatusTemporaryRedirect)
	}))
	defer redirect.Close()
	m := New(config.Config{BrevoAPIKey: "fake-only-key", MailFrom: "sender@example.invalid"})
	m.brevoEndpoint = redirect.URL
	// Retain production timeout and redirect prohibition, replace only the
	// transport in order to trust the local test TLS server certificate.
	m.httpClient.Transport = redirect.Client().Transport
	err := m.SendPasswordReset("recipient@example.invalid", "https://app.example.invalid/reset-password?token=fake")
	if err == nil || targetCalls != 0 {
		t.Fatal("provider redirect was followed or incorrectly reported as success")
	}
}
