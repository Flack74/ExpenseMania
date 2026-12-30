import { Eye, EyeOff, KeyRound, Loader2, Mail } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthFrame } from "@/components/AuthFrame";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";

type AuthMode = "login" | "register" | "forgot";

const intlValues=(key:"currency"|"timeZone") => {
  try { return (Intl as typeof Intl & {supportedValuesOf?:(key:string)=>string[]}).supportedValuesOf?.(key)||[]; } catch { return []; }
};
const regionCurrency:Record<string,string>={IN:"INR",JP:"JPY",US:"USD",GB:"GBP",CA:"CAD",AU:"AUD",NZ:"NZD",SG:"SGD",HK:"HKD",CN:"CNY",KR:"KRW",AE:"AED",SA:"SAR",TH:"THB",ID:"IDR",MY:"MYR",PH:"PHP",BR:"BRL",MX:"MXN",ZA:"ZAR",CH:"CHF",SE:"SEK",NO:"NOK",DK:"DKK",DE:"EUR",FR:"EUR",IT:"EUR",ES:"EUR",NL:"EUR",IE:"EUR",PT:"EUR",FI:"EUR",AT:"EUR",BE:"EUR",GR:"EUR",PL:"PLN"};
export function suggestedCurrency(timezone:string,locale:string){
  const zone=timezone.toLowerCase();
  const byZone:Record<string,string>={"asia/kolkata":"INR","asia/calcutta":"INR","asia/tokyo":"JPY","asia/singapore":"SGD","asia/hong_kong":"HKD","asia/shanghai":"CNY","asia/seoul":"KRW","asia/dubai":"AED","asia/riyadh":"SAR","asia/bangkok":"THB","asia/jakarta":"IDR","asia/kuala_lumpur":"MYR","asia/manila":"PHP","europe/london":"GBP","europe/zurich":"CHF","europe/stockholm":"SEK","europe/oslo":"NOK","europe/copenhagen":"DKK","europe/warsaw":"PLN","america/sao_paulo":"BRL","africa/johannesburg":"ZAR","pacific/auckland":"NZD"};
  if(byZone[zone])return byZone[zone];
  if(zone.startsWith("australia/"))return "AUD";
  if(["europe/paris","europe/berlin","europe/rome","europe/madrid","europe/amsterdam","europe/dublin","europe/lisbon","europe/helsinki","europe/vienna","europe/brussels","europe/athens"].includes(zone))return "EUR";
  const region=locale.split("-").find(part=>/^[A-Z]{2}$/.test(part));
  return (region&&regionCurrency[region])||"USD";
}
function detectedZone(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"}catch{return "UTC"}}


export default function AuthPage({ mode }: { mode: AuthMode }) {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const hydrationError = useAuthStore(state => state.hydrationError);
  const hydrate = useAuthStore(state => state.hydrate);
  const login = useAuthStore((state) => state.login);
  const register = useAuthStore((state) => state.register);
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [timezone,setTimezone]=useState(detectedZone);
  const [currency,setCurrency]=useState(()=>suggestedCurrency(timezone,typeof navigator==="undefined"?"":navigator.language));
  const currencies=useMemo(()=>Array.from(new Set([...Object.values(regionCurrency),...intlValues("currency")])).sort(),[]);
  const timezones=useMemo(()=>Array.from(new Set(["UTC","Asia/Kolkata","Asia/Tokyo",...intlValues("timeZone")])).sort(),[]);

  useEffect(() => {
    setPassword("");
    setShowPassword(false);
  }, [mode]);

  const title = useMemo(() => {
    if (mode === "register") return "Create your account";
    if (mode === "forgot") return "Reset your password";
    return "Welcome back";
  }, [mode]);

  if (!loading && user) return <Navigate to="/" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (mode === "forgot") {
        await api.forgotPassword(cleanEmail);
        toast.success("Reset link sent if the email exists");
        navigate("/login");
        return;
      }
      if (mode === "register") {
        const zone=timezone.trim();
        if(!zone || !currencies.includes(currency)){toast.error("Select a currency and reporting timezone.");return;}
        try{new Intl.DateTimeFormat("en",{timeZone:zone})}catch{toast.error("Enter a valid timezone, such as Asia/Kolkata.");return;}
        await register({ email: cleanEmail, password, name: name.trim() || undefined, currencyPreference:currency, timezone:zone });
        toast.success("Account created");
      } else {
        await login(cleanEmail, password);
        toast.success("Signed in");
      }
      navigate("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title={title} description={mode==="forgot"?"Enter the email you use for your account.":mode==="register"?"Start your own private finance workspace.":"Sign in to continue managing your money."}>
          <div className="glass-card p-5 sm:p-7">
            {loading && <p role="status" className="mb-4 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 size={16} className="animate-spin"/>Checking your session. The server may be waking up.</p>}
            {hydrationError && <div role="status" className="mb-4 rounded-lg border border-border bg-background p-3 text-sm text-muted-foreground"><p>{hydrationError}</p><button type="button" className="mt-2 font-semibold text-primary underline" onClick={()=>void hydrate()}>Retry connection</button></div>}
              {mode !== "forgot" && (
                <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-muted/50 p-1 sm:mb-6">
                  <Link
                    to="/login"
                    className={`rounded-xl px-3 py-2.5 text-center text-sm font-semibold transition sm:px-4 ${
                      mode === "login" ? "bg-primary text-primary-foreground shadow-glow-primary" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    className={`rounded-xl px-3 py-2.5 text-center text-sm font-semibold transition sm:px-4 ${
                      mode === "register" ? "bg-primary text-primary-foreground shadow-glow-primary" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Register
                  </Link>
                </div>
              )}

              <form onSubmit={submit} className="space-y-4">
                {mode === "register" && (
                  <Field label="Name" id="name">
                    <input
                      id="name"
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="name"
                      className="premium-input"
                      maxLength={80}
                      placeholder="Your name"
                    />
                  </Field>
                )}

                <Field label="Email" id="email">
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                      className="premium-input pl-11"
                      placeholder="you@example.com"
                    />
                  </div>
                </Field>

                {mode !== "forgot" && (
                  <Field label="Password" id="password">
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={mode === "register" ? 8 : undefined}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        className="premium-input pl-11 pr-12"
                        placeholder={mode==="register"?"Minimum 8 characters":"Enter your password"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </Field>
                )}

                {mode==="register" && <div className="rounded-xl border border-border bg-background p-3 space-y-3">
                  <p className="text-sm font-semibold">Reporting preferences</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Currency" id="signup-currency"><select required id="signup-currency" className="premium-input" value={currency} onChange={e=>setCurrency(e.target.value)}>{currencies.map(code=><option key={code} value={code}>{code}</option>)}</select></Field>
                    <Field label="Timezone" id="signup-timezone"><input id="signup-timezone" className="premium-input" list="signup-timezones" required value={timezone} onChange={e=>setTimezone(e.target.value)} autoComplete="off" placeholder="Asia/Kolkata"/><datalist id="signup-timezones">{timezones.map(zone=><option key={zone} value={zone}/>)}</datalist></Field>
                  </div><p className="text-xs text-muted-foreground">Suggested from your browser settings, not your location. Choose your preferred currency and reporting timezone. You can change these later in Settings.</p>
                </div>}
                {mode === "login" && (
                  <div className="flex justify-end">
                    <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-glow-primary transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Log in"}
                </button>
              </form>

              {mode === "forgot" && (
                <Link to="/login" className="mt-5 block text-center text-sm font-medium text-muted-foreground hover:text-foreground">
                  Back to login
                </Link>
              )}
          </div>
    </AuthFrame>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
