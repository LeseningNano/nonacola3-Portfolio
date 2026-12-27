"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });
      if (!result?.ok || result.error) {
        setError(result?.error === "CredentialsSignin" ? "用户名或密码错误" : "登录服务暂时不可用，请稍后重试。");
        setLoading(false);
        return;
      }
      window.location.assign("/dashboard");
    } catch {
      setError("无法连接登录服务，请检查网络后重试。");
      setLoading(false);
    }
  }

  return (
    <main data-admin-theme="dark" className="grid min-h-dvh place-items-center bg-admin-canvas px-4 py-6 text-admin-fg">
      <form
        onSubmit={handleSubmit}
        aria-labelledby="login-title"
        aria-busy={loading}
        onChange={() => { if (error) setError(""); }}
        className="w-full max-w-[22.5rem] space-y-4 rounded-[var(--ui-panel-radius)] border border-admin-line bg-admin-panel p-6"
      >
        <div className="space-y-1.5 pb-2">
          <p className="font-pixel text-2xl leading-none text-white">nonacola3</p>
          <h1 id="login-title" className="text-xs text-admin-fg-3">管理后台登录</h1>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="username" className="text-xs text-admin-fg-2">用户名</Label>
          <Input
            id="username"
            autoFocus
            required
            readOnly={loading}
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-[var(--ui-touch)] md:h-[var(--ui-field)]"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-xs text-admin-fg-2">密码</Label>
          <Input
            id="password"
            type="password"
            required
            readOnly={loading}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-[var(--ui-touch)] md:h-[var(--ui-field)]"
          />
        </div>
        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-admin-danger">
            <CircleAlert aria-hidden="true" className="size-3.5" />
            {error}
          </p>
        ) : null}
        <Button type="submit" className="h-[var(--ui-touch)] w-full md:h-[var(--ui-field)]" disabled={loading}>
          {loading ? "登录中…" : "登录"}
        </Button>
      </form>
    </main>
  );
}
