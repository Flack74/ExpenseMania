import { useEffect, useState } from "react";
import type { User } from "@/lib/types";

export function avatarURL(raw?: string): string {
  if (!raw?.trim()) return "";
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

export function ProfileAvatar({user,className=""}:{user:Pick<User,"name"|"email"|"avatar">|null;className?:string}) {
  const url=avatarURL(user?.avatar);
  const [broken,setBroken]=useState(false);
  useEffect(()=>setBroken(false),[url]);
  const initials=(user?.name?.trim() || user?.email?.split("@")[0] || "E").split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase();
  return <span className={"relative inline-grid shrink-0 place-items-center overflow-hidden bg-accent font-bold text-accent-foreground "+className}>
    {url&&!broken?<img src={url} referrerPolicy="no-referrer" alt="" className="h-full w-full object-cover" onError={()=>setBroken(true)}/>:initials}
  </span>;
}
