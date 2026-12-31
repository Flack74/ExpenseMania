import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useAuthStore } from "@/stores/auth";
import { avatarURL } from "@/components/ProfileAvatar";
import SettingsPage from "@/pages/SettingsPage";
import AuthPage, {suggestedCurrency} from "@/pages/AuthPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import { api } from "@/lib/api";

vi.mock("@/lib/api",()=>({api:{
  me:vi.fn(),login:vi.fn(),register:vi.fn(),signup:vi.fn(),logout:vi.fn(),deleteAccount:vi.fn(),updateProfile:vi.fn(),forgotPassword:vi.fn(),resetPassword:vi.fn(),
}}));
const user={id:"test",name:"Test User",email:"test@example.invalid",currencyPreference:"INR",timezone:"Asia/Kolkata"};
beforeEach(()=>{cleanup();vi.resetAllMocks();useAuthStore.getState().clearSession()});

describe("authentication state",()=>{
  it("keeps a temporary server outage separate from an expired session and retries",async()=>{
    vi.mocked(api.me).mockRejectedValueOnce(Object.assign(new Error("cold start"),{status:503})).mockResolvedValueOnce(user);
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().hydrationError).toMatch(/waking up/);
    expect(useAuthStore.getState().user).toBeNull();
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().user).toEqual(user);
    expect(useAuthStore.getState().hydrationError).toBeNull();
  });
  it("only treats explicit 401 as expired",async()=>{
    vi.mocked(api.me).mockRejectedValueOnce(Object.assign(new Error("expired"),{status:401}));
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().hydrationError).toBeNull();
  });
  it("does not overwrite another user profile with a stale response",()=>{
    useAuthStore.setState({user});useAuthStore.getState().updateUser({...user,id:"other"});
    expect(useAuthStore.getState().user?.id).toBe("test");
  });
});
describe("profile and account",()=>{
  it("allows only HTTPS avatar URL without embedded credentials",()=>{
    expect(avatarURL("https://example.invalid/a.png")).toBe("https://example.invalid/a.png");
    expect(avatarURL("http://example.invalid/a.png")).toBe("");
    expect(avatarURL("https://user:pass@example.invalid/a")).toBe("");
    expect(avatarURL("javascript:alert(1)")).toBe("");
  });
  it("requires typed DELETE and password before calling mocked delete endpoint",async()=>{
    useAuthStore.setState({user,loading:false});
    vi.mocked(api.deleteAccount).mockResolvedValue({deleted:true});
    render(<MemoryRouter><SettingsPage/></MemoryRouter>);
    fireEvent.click(screen.getByRole("button",{name:"Delete account"}));
    const submit=screen.getByRole("button",{name:"Delete permanently"});
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Type DELETE"),{target:{value:"delete"}});
    fireEvent.change(screen.getByLabelText("Current password"),{target:{value:"test-password"}});
    expect(submit).toBeDisabled();
    expect(api.deleteAccount).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Type DELETE"),{target:{value:"DELETE"}});
    fireEvent.click(submit);
    await waitFor(()=>expect(api.deleteAccount).toHaveBeenCalledWith("test-password"));
    await waitFor(()=>expect(useAuthStore.getState().user).toBeNull());
  });
  it("submits reset token and new password through the existing mocked reset endpoint",async()=>{
    vi.mocked(api.resetPassword).mockResolvedValue({message:"done"});
    render(<MemoryRouter initialEntries={["/reset-password?token=test-token"]}><Routes><Route path="/reset-password" element={<ResetPasswordPage/>}/><Route path="/login" element={<span>Login</span>}/></Routes></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("New password"),{target:{value:"new-test-password"}});
    fireEvent.change(screen.getByLabelText("Confirm password"),{target:{value:"new-test-password"}});
    fireEvent.click(screen.getByRole("button",{name:"Reset password"}));
    await waitFor(()=>expect(api.resetPassword).toHaveBeenCalledWith("test-token","new-test-password"));
    await waitFor(()=>expect(screen.getByText("Login")).toBeInTheDocument());
  });
});

it("suggests known currency without geolocation and signs up with explicitly edited preferences",async()=>{
  expect(suggestedCurrency("Asia/Tokyo","en-US")).toBe("JPY");
  expect(suggestedCurrency("Asia/Kolkata","en-US")).toBe("INR");
  vi.mocked(api.signup).mockResolvedValue({user:{...user,currencyPreference:"JPY",timezone:"Asia/Tokyo"}});
  render(<MemoryRouter initialEntries={["/register"]}><Routes><Route path="/register" element={<AuthPage mode="register"/>}/><Route path="/" element={<span>Dashboard</span>}/></Routes></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Name"),{target:{value:"New User"}});
  fireEvent.change(screen.getByLabelText("Email"),{target:{value:"NEW@example.invalid"}});
  fireEvent.change(screen.getByLabelText("Password"),{target:{value:"test-password"}});
  fireEvent.change(screen.getByLabelText("Currency"),{target:{value:"JPY"}});
  fireEvent.change(screen.getByLabelText("Timezone"),{target:{value:"Asia/Tokyo"}});
  fireEvent.click(screen.getByRole("button",{name:"Create account"}));
  await waitFor(()=>expect(api.signup).toHaveBeenCalledWith("new@example.invalid","test-password","New User",{currencyPreference:"JPY",timezone:"Asia/Tokyo"}));
  await waitFor(()=>expect(screen.getByText("Dashboard")).toBeInTheDocument());
});
