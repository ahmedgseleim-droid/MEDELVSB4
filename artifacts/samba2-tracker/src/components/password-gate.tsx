import { useState } from "react";
import { login, type UserRole } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ContactFooter } from "@/components/contact-footer";

interface PasswordGateProps {
  onSuccess: (role: UserRole, username: string) => void;
}

export function PasswordGate({ onSuccess }: PasswordGateProps) {
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await login("", password);
    setLoading(false);
    if (result) {
      onSuccess(result.role, result.username);
    } else {
      setError("Incorrect password. Please try again.");
      setPassword("");
    }
  };

  return (
    <div className="flex min-h-screen flex-col" style={{ background: "#F0F0F0" }}>
      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="bg-white rounded-2xl shadow-xl p-10 w-full max-w-sm" style={{ border: "2px solid #C60C30" }}>

        <div className="mb-8 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <img src={`${import.meta.env.BASE_URL}medel-logo.png`} alt="MED-EL" className="h-8 w-auto" />
            <span className="text-2xl font-bold tracking-widest uppercase" style={{ color: "#C60C30" }}>
              MEDEL
            </span>
          </div>
          <h1 className="text-3xl font-bold mb-1" style={{ color: "#C60C30" }}>
            Device Tracker
          </h1>
          <p className="text-sm" style={{ color: "#979594" }}>
            Sign in to continue
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="password" style={{ color: "#0D0D0D" }}>Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              autoFocus
              autoComplete="current-password"
              style={{ borderColor: "#E4E4E4" }}
            />
          </div>

          {error && (
            <p className="text-sm font-medium" style={{ color: "#C60C30" }}>
              {error}
            </p>
          )}

          <Button
            type="submit"
            className="w-full font-semibold text-white mt-2"
            style={{ background: "#C60C30" }}
            disabled={loading || !password}
          >
            {loading ? "Signing in…" : "Sign In"}
          </Button>
        </form>
        </div>
      </div>
      <ContactFooter />
    </div>
  );
}
