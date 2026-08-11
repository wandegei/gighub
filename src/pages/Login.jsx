import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Eye, EyeOff } from "lucide-react";
import { useSearchParams } from "react-router-dom";

export default function Login() {
  console.log("🔄 Login component rendered");

  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [searchParams] = useSearchParams();

  useEffect(() => {
    console.log("🚀 useEffect triggered");
    initPage();
  }, []);

  const initPage = async () => {
    try {
      console.log("📄 initPage started");

      /* ---------- CHECK REFERRAL LINK ---------- */

      const ref = searchParams.get("ref");

      console.log("🎯 Referral code:", ref);

      if (ref) {
        console.log("✅ Referral detected. Switching to signup mode.");
        setReferralCode(ref);
        setMode("signup");
      }

      /* ---------- CHECK IF USER ALREADY LOGGED IN ---------- */

      console.log("👤 Checking current user...");

      const { data, error } = await supabase.auth.getUser();

      console.log("👤 getUser response:", data);
      console.log("❌ getUser error:", error);

      if (data?.user && !ref) {
        console.log("✅ User already logged in. Redirecting...");
        window.location.href = "/";
      }
    } catch (err) {
      console.error("🔥 initPage failed:", err);
    }
  };

  /* ---------- LOGIN ---------- */

  const handleLogin = async () => {
    console.log("🔐 Login button clicked");

    setError("");

    if (!email || !password) {
      console.warn("⚠️ Missing email or password");
      setError("Please enter email and password");
      return;
    }

    try {
      setLoading(true);

      console.log("📤 Sending login request");
      console.log("📧 Email:", email);

      const response = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      console.log("📥 Login response:", response);

      const { data, error } = response;

      console.log("👤 Login user:", data?.user);
      console.log("❌ Login error:", error);

      if (error) {
        setError(error.message);
      } else {
        console.log("✅ Login successful");
        window.location.href = "/";
      }
    } catch (err) {
      console.error("🔥 Login exception:", err);
      setError("Unexpected error occurred.");
    } finally {
      console.log("🏁 Login request finished");
      setLoading(false);
    }
  };

  /* ---------- SIGNUP ---------- */

  const handleSignup = async () => {
    console.log("📝 Signup button clicked");

    setError("");

    if (!email || !password) {
      console.warn("⚠️ Missing email or password");
      setError("Please enter email and password");
      return;
    }

    try {
      setLoading(true);

      console.log("📤 Sending signup request");
      console.log("📧 Email:", email);
      console.log("🎯 Referral Code:", referralCode);

      const response = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            referral_code: referralCode || null,
          },
        },
      });

      console.log("📥 Signup response:", response);

      const { data, error } = response;

      console.log("👤 Signup user:", data?.user);
      console.log("📧 Session:", data?.session);
      console.log("❌ Signup error:", error);

      if (error) {
        console.error("🚨 Signup failed:", error);
        setError(error.message);
      } else {
        console.log("✅ Signup successful");
        setError("Account created! Check your email to confirm.");
      }
    } catch (err) {
      console.error("🔥 Signup exception:", err);
      setError("Unexpected error occurred.");
    } finally {
      console.log("🏁 Signup request finished");
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#1A1D2E] w-full max-w-md p-8 rounded-2xl shadow-xl">
      {/* Existing JSX remains unchanged */}

      {mode === "login" ? (
        <button
          onClick={handleLogin}
          disabled={loading}
          className="w-full bg-[#FF6633] hover:bg-[#e05528] text-white py-3 rounded-lg font-medium flex items-center justify-center"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            "Login"
          )}
        </button>
      ) : (
        <button
          onClick={handleSignup}
          disabled={loading}
          className="w-full bg-[#FF6633] hover:bg-[#e05528] text-white py-3 rounded-lg font-medium flex items-center justify-center"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            "Create Account"
          )}
        </button>
      )}
    </div>
  );
}