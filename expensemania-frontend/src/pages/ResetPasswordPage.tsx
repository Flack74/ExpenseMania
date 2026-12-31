import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AuthFrame } from "@/components/AuthFrame";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = useMemo(() => params.get("token") || "", [params]);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      await api.resetPassword(token, password);
      useAuthStore.getState().clearSession();
      toast.success("Password reset complete");
      navigate("/login",{replace:true});
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Password reset failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title="Set a new password" description="Choose a strong password to protect your personal finance account.">
          <div className="glass-card p-5 sm:p-7">
              {!token ? (
                <div className="space-y-4 text-center">
                  <p className="text-sm text-muted-foreground">This reset link is missing a token.</p>
                  <Link to="/forgot-password" className="inline-flex rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
                    Request a new link
                  </Link>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-4">
                  <PasswordField
                    id="password"
                    label="New password"
                    value={password}
                    show={showPassword}
                    onToggle={() => setShowPassword((value) => !value)}
                    onChange={setPassword}
                  />
                  <PasswordField
                    id="confirm"
                    label="Confirm password"
                    value={confirm}
                    show={showPassword}
                    onToggle={() => setShowPassword((value) => !value)}
                    onChange={setConfirm}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-glow-primary transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    Reset password
                  </button>
                </form>
              )}
          </div>
    </AuthFrame>
  );
}

function PasswordField({
  id,
  label,
  value,
  show,
  onToggle,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  show: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
}) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      <div className="relative">
        <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          id={id}
          type={show ? "text" : "password"}
          required
          minLength={8}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="premium-input pl-11 pr-12"
          autoComplete="new-password"
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </label>
  );
}
