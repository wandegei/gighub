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
      className={`flex items-center gap-2 sm:gap-3 min-w-0 ${className}`}
    >
      <div
        className={`${
          mobile
            ? "w-9 h-9 rounded-lg"
            : "w-9 h-9 sm:w-11 sm:h-11 md:w-14 md:h-14 rounded-lg sm:rounded-xl md:rounded-2xl"
        } bg-white shadow-lg border border-gray-200 flex items-center justify-center p-1.5 sm:p-2 flex-shrink-0`}
      >
        <img
          src={LOGO_URL}
          alt="Mikono Gigs"
          className="w-full h-full object-contain"
          draggable={false}
        />
      </div>

      <div className="leading-tight min-w-0">
        <h1
          className={`font-bold text-white truncate ${
            mobile ? "text-base" : "text-base sm:text-lg md:text-xl"
          }`}
        >
          Mikono Gigs
        </h1>

        {showTagline && (
          <p className="text-[10px] sm:text-xs text-gray-400 truncate whitespace-nowrap">
            Trusted Professionals
          </p>
        )}
      </div>
    </Link>
  );
}