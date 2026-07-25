import { Link } from "react-router-dom";
import { createPageUrl } from "../utils";

const LOGO_URL =
  "https://cwvfozdugyzkzalbrhpo.supabase.co/storage/v1/object/public/profiles/WhatsApp_Image_2026-07-24_at_9.28.24_PM-removebg-preview.png";

export default function Logo({
  mobile = false,
  showTagline = false,
  className = "",
}) {
  return (
    <Link
      to={createPageUrl("Home")}
      className={`flex items-center gap-3 ${className}`}
    >
      <div
        className={`${
          mobile ? "w-11 h-11 rounded-xl" : "w-14 h-14 rounded-2xl"
        } bg-white shadow-lg border border-gray-200 flex items-center justify-center p-2 flex-shrink-0`}
      >
        <img
          src={LOGO_URL}
          alt="Mikono Gigs"
          className="w-full h-full object-contain"
          draggable={false}
        />
      </div>

      <div className="leading-tight">
        <h1
          className={`font-bold text-white ${
            mobile ? "text-lg" : "text-xl"
          }`}
        >
          Mikono Gigs
        </h1>

        {showTagline && (
          <p className="text-xs text-gray-400">
            Find Trusted Local Professionals
          </p>
        )}
      </div>
    </Link>
  );
}