import { Loader2, Save, Palette, ShieldCheck, Trash2, Mail } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { avatarURL, ProfileAvatar } from "@/components/ProfileAvatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { ThemePreference, useThemeStore } from "@/stores/theme";

const themeOptions: Array<{ value: ThemePreference; label: string; desc: string }> = [
  { value: "light", label: "Light", desc:"Bright workspace" },
  { value: "dark", label: "Dark", desc:"Low-light workspace" },
  { value: "system", label: "System", desc:"Follow your device" },
];

export default function SettingsPage() {
  const user = useAuthStore(state => state.user);
  const updateUser = useAuthStore(state => state.updateUser);
  const clearSession = useAuthStore(state => state.clearSession);
  const {theme,setTheme}=useThemeStore();
  const [name,setName]=useState("");
  const [avatar,setAvatar]=useState("");
  const [currency,setCurrency]=useState("INR");
  const [timezone,setTimezone]=useState("Asia/Kolkata");
  const [busy,setBusy]=useState(false);
  const [sending,setSending]=useState(false);
  const [open,setOpen]=useState(false);
  const [phrase,setPhrase]=useState("");
  const [password,setPassword]=useState("");
  const [deleteBusy,setDeleteBusy]=useState(false);
  const [deleteError,setDeleteError]=useState("");
  useEffect(()=>{
    if(!user)return;
    setName(user.name||user.username||"");
    setAvatar(user.avatar||"");
    setCurrency(user.currencyPreference||"INR");
    setTimezone(user.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Kolkata");
  },[user]);
  async function submit(event: FormEvent<HTMLFormElement>){
    event.preventDefault();
    const cleanAvatar=avatarURL(avatar);
    if(avatar.trim()&&!cleanAvatar){toast.error("Enter a valid HTTPS image URL or leave it empty.");return}
    const code=currency.trim().toUpperCase();
    if(!/^[A-Z]{3}$/.test(code)){toast.error("Enter a three-letter currency code, such as INR.");return}
    try{new Intl.DateTimeFormat("en",{timeZone:timezone.trim()})}catch{toast.error("Enter a valid timezone, such as Asia/Kolkata.");return}
    setBusy(true);
    try{
      const next=await api.updateProfile({name:name.trim(),username:name.trim(),avatar:cleanAvatar,currencyPreference:code,timezone:timezone.trim(),themePreference:theme});
      updateUser(next);
      toast.success("Settings saved");
    }catch(error){toast.error(error instanceof Error?error.message:"Could not save settings")}
    finally{setBusy(false)}
  }
  async function reset(){
    if(!user)return;
    setSending(true);
    try{await api.forgotPassword(user.email);toast.success("Password reset link requested. Check your inbox.")}
    catch(error){toast.error(error instanceof Error?error.message:"Could not request a reset link")}
    finally{setSending(false)}
  }
  function setDeleteOpen(next:boolean){
    if(deleteBusy)return;
    setOpen(next);setPhrase("");setPassword("");setDeleteError("");
  }
  async function deleteAccount(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(phrase!=="DELETE"||!password||deleteBusy)return;
    setDeleteBusy(true);setDeleteError("");
    try{
      const result=await api.deleteAccount(password);
      if(!result.deleted)throw new Error("The account could not be confirmed deleted.");
      setPassword("");clearSession();toast.success("Account deleted");
    }catch(error){setDeleteError(error instanceof Error?error.message:"Account deletion failed");setDeleteBusy(false)}
  }
  return <AppShell eyebrow="ACCOUNT" title="Settings">
    <p className="mb-5 text-sm text-muted-foreground">Manage your profile, display preferences and account security.</p>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <form onSubmit={submit} className="glass-card p-5 sm:p-7">
        <div className="mb-6 flex items-center gap-3"><ProfileAvatar user={user} className="h-16 w-16 rounded-2xl text-xl"/><div className="min-w-0"><h2 className="text-xl font-bold">Profile</h2><p className="truncate text-sm text-muted-foreground">{user?.email}</p></div></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Display name" id="profile-name"><input id="profile-name" required className="premium-input" value={name} onChange={e=>setName(e.target.value)} maxLength={80}/></Field>
          <Field label="Email (read only)" id="profile-email"><input id="profile-email" className="premium-input text-muted-foreground" value={user?.email||""} readOnly/></Field>
          <div className="sm:col-span-2"><Field label="Avatar image URL (optional)" id="profile-avatar"><input id="profile-avatar" type="url" className="premium-input" value={avatar} onChange={e=>setAvatar(e.target.value)} placeholder="https://…" maxLength={2048} autoComplete="off"/></Field><p className="mt-2 text-xs text-muted-foreground">Use an HTTPS image URL. Leave blank for initials. The image host may see your IP address.</p></div>
          <Field label="Currency" id="profile-currency"><input id="profile-currency" required className="premium-input uppercase" value={currency} onChange={e=>setCurrency(e.target.value)} maxLength={3}/></Field>
          <Field label="Timezone" id="profile-timezone"><input id="profile-timezone" required className="premium-input" value={timezone} onChange={e=>setTimezone(e.target.value)} maxLength={80}/></Field>
        </div>
        <div className="my-6 border-t border-border pt-6">
          <div className="mb-3 flex items-center gap-2"><Palette size={18} className="text-primary"/><h3 className="font-bold">Appearance</h3></div>
          <div className="grid gap-2 sm:grid-cols-3">{themeOptions.map(t=><button key={t.value} type="button" onClick={()=>setTheme(t.value)} aria-pressed={theme===t.value} className={"rounded-xl border p-3 text-left transition "+(theme===t.value?"border-primary bg-accent":"border-border bg-background hover:border-primary")}><span className="block text-sm font-bold">{t.label}</span><span className="block text-xs text-muted-foreground">{t.desc}</span></button>)}</div>
          <p className="mt-2 text-xs text-muted-foreground">Save changes to sync your preference with your account.</p>
        </div>
        <button type="submit" className="finance-btn primary w-full sm:w-auto" disabled={busy}>{busy?<Loader2 size={16} className="animate-spin"/>:<Save size={16}/>}Save changes</button>
      </form>
      <div className="space-y-5">
        <section className="glass-card p-5 sm:p-6"><div className="mb-4 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground"><ShieldCheck size={22}/></span><div><h2 className="text-lg font-bold">Security</h2><p className="text-xs text-muted-foreground">Email and password authentication</p></div></div><p className="text-sm text-muted-foreground">Request a secure reset link to change your password. It will be sent to your registered email.</p><button className="finance-btn mt-4 w-full" onClick={()=>void reset()} disabled={sending}>{sending?<Loader2 size={16} className="animate-spin"/>:<Mail size={16}/>}Send password reset link</button></section>
        <section className="glass-card p-5 sm:p-6"><div className="mb-4 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-destructive/10 text-destructive"><Trash2 size={22}/></span><div><h2 className="text-lg font-bold">Danger zone</h2><p className="text-xs text-muted-foreground">Permanent account actions</p></div></div><p className="text-sm text-muted-foreground">Deleting your account removes your profile and associated financial records. This cannot be undone. Export anything you want to keep first.</p><button className="finance-btn mt-4 w-full border-destructive text-destructive" onClick={()=>setDeleteOpen(true)}><Trash2 size={16}/>Delete account</button></section>
      </div>
    </div>
    <Dialog open={open} onOpenChange={setDeleteOpen}>
      <DialogContent onEscapeKeyDown={e=>{if(deleteBusy)e.preventDefault()}} onInteractOutside={e=>{if(deleteBusy)e.preventDefault()}} className="max-w-[calc(100%-2rem)] sm:max-w-md">
        <DialogHeader><DialogTitle>Delete your account permanently?</DialogTitle><DialogDescription>This deletes your account and associated financial data. Type DELETE and enter your current password to confirm.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={deleteAccount}>
          <Field label="Type DELETE" id="delete-confirm"><input id="delete-confirm" className="premium-input" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={phrase} onChange={e=>setPhrase(e.target.value)} disabled={deleteBusy} required/></Field>
          <Field label="Current password" id="delete-password"><input id="delete-password" type="password" className="premium-input" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required disabled={deleteBusy}/></Field>
          {deleteError&&<p role="alert" className="text-sm text-destructive">{deleteError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button className="finance-btn" type="button" onClick={()=>setDeleteOpen(false)} disabled={deleteBusy}>Cancel</button><button className="finance-btn bg-destructive text-destructive-foreground" type="submit" disabled={phrase!=="DELETE"||!password||deleteBusy}>{deleteBusy?<Loader2 size={16} className="animate-spin"/>:<Trash2 size={16}/>}Delete permanently</button></div>
        </form>
      </DialogContent>
    </Dialog>
  </AppShell>;
}
function Field({label,id,children}:{label:string;id:string;children:ReactNode}){
  return <label htmlFor={id} className="block"><span className="mb-2 block text-sm font-semibold">{label}</span>{children}</label>;
}
