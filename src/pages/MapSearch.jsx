import React, { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { Link } from "react-router-dom";
import { createPageUrl } from "../utils";
import { supabase } from "@/lib/supabaseClient";
import { MapPin, Star, Navigation, LocateFixed, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

/* Fix Leaflet marker icons */
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png",
  shadowUrl:
    "https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png",
});

/* A distinct blue-dot icon for "your location", so it doesn't look like a provider pin */
const userLocationIcon = L.divIcon({
  className: "",
  html: `<div style="
    width: 18px; height: 18px; border-radius: 50%;
    background: #4285F4; border: 3px solid white;
    box-shadow: 0 0 0 2px rgba(66,133,244,0.4), 0 2px 6px rgba(0,0,0,0.4);
  "></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

/* Map fly animation + fixes the "grey tile" bug that happens when
   the container is inside a responsive flex/grid layout */
function LocationMarker({ position }) {
  const map = useMap();

  useEffect(() => {
    map.flyTo(position, 13);
  }, [position, map]);

  // Force Leaflet to re-measure its container after layout settles
  // (fixes blank/grey tiles on mobile where the grid reflows after mount)
  useEffect(() => {
    const invalidate = () => map.invalidateSize();
    const timeout = setTimeout(invalidate, 250);

    window.addEventListener("resize", invalidate);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("resize", invalidate);
    };
  }, [map]);

  return null;
}

/* Haversine formula: distance in km between two lat/lng points */
function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const DISTANCE_FILTERS = [
  { label: "Any distance", value: null },
  { label: "Within 1 km", value: 1 },
  { label: "Within 5 km", value: 5 },
  { label: "Within 10 km", value: 10 },
  { label: "Within 25 km", value: 25 },
];

export default function MapSearch() {
  const [providers, setProviders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchLocation, setSearchLocation] = useState("");
  const [mapCenter, setMapCenter] = useState([0.3476, 32.5825]); // Kampala

  // Geolocation state
  const [userLocation, setUserLocation] = useState(null); // [lat, lng] — from GPS
  const [userLocationLabel, setUserLocationLabel] = useState(""); // reverse-geocoded place name
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [maxDistance, setMaxDistance] = useState(15); // km — default radius once a location/search is active

  // Typed-location search state
  const [searchedLocation, setSearchedLocation] = useState(null); // [lat, lng] — from typed search
  const [searchedLabel, setSearchedLabel] = useState(""); // what the user actually searched for
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  // The point we filter/sort providers against — GPS takes priority over a typed search
  const activeCenter = userLocation || searchedLocation;

  useEffect(() => {
    loadData();
  }, []);

  // Small set of well-known local shortcuts checked first (instant, no network call).
  // Anything NOT in here now falls through to live geocoding, so any place name works
  // (this is what fixes searches like "Sironko" that previously did nothing).
  const knownLocations = {
    kampala: [0.3476, 32.5825],
    nakawa: [0.3136, 32.5811],
    kololo: [0.3345, 32.6025],
    ntinda: [0.292, 32.647],
    makerere: [0.3567, 32.5643],
  };

  /* Load data from Supabase */
  const loadData = async () => {
    setLoading(true);

    const [providersRes, reviewsRes, categoriesRes, verificationsRes] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("user_type", "provider"),
        supabase.from("reviews").select("*"),
        supabase.from("categories").select("*").order("name", { ascending: true }),
        supabase.from("verifications").select("*").eq("status", "verified"),
      ]);

    setProviders(providersRes.data || []);
    setReviews(reviewsRes.data || []);
    setCategories(categoriesRes.data || []);
    setVerifications(verificationsRes.data || []);

    setLoading(false);
  };

  /* Provider rating */
  const getProviderRating = (providerId) => {
    const providerReviews = reviews.filter((r) => r.provider_id === providerId);

    if (!providerReviews.length) {
      return { avg: "New", count: 0 };
    }

    const avg =
      providerReviews.reduce((sum, r) => sum + r.rating, 0) /
      providerReviews.length;

    return {
      avg: avg.toFixed(1),
      count: providerReviews.length,
    };
  };

  /* Verification check */
  const isVerified = (providerId) => {
    return verifications.some((v) => v.provider_id === providerId);
  };

  /* Location search by typed name — checks local shortcuts first,
     then falls back to real geocoding (OpenStreetMap Nominatim) so
     ANY place name works, not just the 5 hardcoded neighborhoods. */
  const handleLocationSearch = async () => {
    const raw = searchLocation.trim();
    const key = raw.toLowerCase();

    if (!raw) return;

    setSearchError("");

    // 1. Instant local shortcut match
    if (knownLocations[key]) {
      setMapCenter(knownLocations[key]);
      setSearchedLocation(knownLocations[key]);
      setSearchedLabel(raw);
      setUserLocation(null);
      setLocationError("");
      return;
    }

    // 2. Live geocoding for anything else (e.g. "Sironko", "Mbale", "Gulu"...)
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ug&q=${encodeURIComponent(
          raw
        )}`,
        { headers: { Accept: "application/json" } }
      );

      if (!res.ok) throw new Error("Geocoding request failed");

      const results = await res.json();

      if (!results.length) {
        setSearchError(`Couldn't find "${raw}". Try a different spelling or a nearby town.`);
        return;
      }

      const { lat, lon } = results[0];
      const coords = [parseFloat(lat), parseFloat(lon)];
      setMapCenter(coords);
      setSearchedLocation(coords);
      setSearchedLabel(raw);
      setUserLocation(null); // typed search overrides "my location" mode
      setLocationError("");
    } catch (err) {
      setSearchError("Couldn't search that location right now. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  /* "Use My Location" - browser geolocation, then reverse-geocode to a place
     name so we can still text-match providers who have no lat/lng saved. */
  const handleUseMyLocation = () => {
    setLocationError("");
    setSearchError("");

    if (!("geolocation" in navigator)) {
      setLocationError("Your browser doesn't support location detection.");
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const coords = [position.coords.latitude, position.coords.longitude];
        setUserLocation(coords);
        setSearchedLocation(null);
        setSearchedLabel("");
        setMapCenter(coords);
        setSearchLocation("");

        // Best-effort reverse geocode so text-only providers can still match
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords[0]}&lon=${coords[1]}`,
            { headers: { Accept: "application/json" } }
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data.address || {};
            const placeName =
              addr.suburb || addr.town || addr.city || addr.county || addr.state || "";
            setUserLocationLabel(placeName);
          }
        } catch {
          // Reverse geocoding is a nice-to-have — silently skip on failure
        }

        setLocating(false);
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationError(
            "Location access was denied. Please enable location permissions in your browser settings to find providers near you."
          );
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setLocationError("Your location couldn't be determined. Please try again.");
        } else if (error.code === error.TIMEOUT) {
          setLocationError("Location request timed out. Please try again.");
        } else {
          setLocationError("Something went wrong getting your location.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  /* Attach distance from the active center (GPS location or a typed search)
     to each provider that has coordinates */
  const providersWithDistance = providers.map((p) => {
    if (!activeCenter || !p.latitude || !p.longitude) {
      return { ...p, distance: null };
    }
    return {
      ...p,
      distance: distanceKm(activeCenter[0], activeCenter[1], p.latitude, p.longitude),
    };
  });

  // The place name we're currently searching/browsing near, used to text-match
  // providers who don't have coordinates saved on their profile at all.
  const activeAreaLabel = searchedLabel || userLocationLabel;

  const textMatchesArea = (providerLocationText) => {
    if (!activeAreaLabel || !providerLocationText) return false;
    const a = activeAreaLabel.toLowerCase().trim();
    const b = providerLocationText.toLowerCase().trim();
    return b.includes(a) || a.includes(b);
  };

  /* Once a location is active (GPS or a search), only show providers that are
     either within the distance radius (has coordinates) OR whose typed
     "location" text matches the area name (no coordinates saved, but the
     provider clearly is in that area). With no active center, show everyone. */
  const visibleProviders = providersWithDistance
    .filter((p) => {
      if (!activeCenter) return true;

      if (p.distance != null) {
        return maxDistance == null || p.distance <= maxDistance;
      }

      // No coordinates on this provider — fall back to matching the location text
      return textMatchesArea(p.location);
    })
    .sort((a, b) => {
      if (a.distance == null && b.distance == null) return 0;
      if (a.distance == null) return 1;
      if (b.distance == null) return -1;
      return a.distance - b.distance;
    });

  const formatDistance = (km) => {
    if (km == null) return null;
    if (km < 1) return `${Math.round(km * 1000)} m away`;
    return `${km.toFixed(1)} km away`;
  };

  /* Loading state */
  if (loading) {
    return (
      <div className="flex justify-center items-center h-[60vh] text-white">
        Loading map...
      </div>
    );
  }

  return (
    <div className="min-h-screen py-6 sm:py-8 lg:py-12">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-1 sm:mb-2">
            Map Search
          </h1>
          <p className="text-sm sm:text-base text-[#FF6B3D]">
            Find providers near you
          </p>
        </div>

        {/* Search + Use My Location */}
        <div className="mb-3 flex flex-col sm:flex-row gap-2">
          <Input
            value={searchLocation}
            onChange={(e) => setSearchLocation(e.target.value)}
            placeholder="Search location (Kampala, Sironko, Mbale...)"
            className="input-dark flex-1 min-w-0"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleLocationSearch();
              }
            }}
          />

          <div className="flex gap-2">
            <Button
              onClick={handleLocationSearch}
              disabled={searching}
              className="btn-primary flex-1 sm:flex-none"
            >
              {searching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Navigation className="w-4 h-4" />
              )}
              <span className="ml-2 sm:hidden">Search</span>
            </Button>

            <Button
              onClick={handleUseMyLocation}
              disabled={locating}
              variant="outline"
              className="flex-1 sm:flex-none whitespace-nowrap"
            >
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4" />
              )}
              <span className="ml-2">Use My Location</span>
            </Button>
          </div>
        </div>

        {/* Distance filter — appears once a location (GPS or searched area) is active */}
        {activeCenter && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-500 mr-1">
              {searchedLabel ? `Near "${searchedLabel}":` : "Near you:"}
            </span>
            {DISTANCE_FILTERS.map((f) => (
              <button
                key={f.label}
                onClick={() => setMaxDistance(f.value)}
                className={`text-xs sm:text-sm px-3 py-1.5 rounded-full border transition-colors ${
                  maxDistance === f.value
                    ? "bg-[#FF6B3D] border-[#FF6B3D] text-white"
                    : "border-gray-700 text-gray-400 hover:border-gray-500"
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              onClick={() => {
                setUserLocation(null);
                setUserLocationLabel("");
                setSearchedLocation(null);
                setSearchedLabel("");
                setSearchLocation("");
              }}
              className="text-xs sm:text-sm px-3 py-1.5 rounded-full border border-gray-700 text-gray-500 hover:border-gray-500 hover:text-gray-300"
            >
              Clear
            </button>
          </div>
        )}

        {(locationError || searchError) && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="w-4 h-4" />
            <AlertDescription>{locationError || searchError}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* MAP */}
          <div className="lg:col-span-2">
            <div
              className="card-dark p-1.5 sm:p-2 rounded-xl overflow-hidden relative z-0"
              style={{ height: "clamp(320px, 55vh, 600px)" }}
            >
              <MapContainer
                center={mapCenter}
                zoom={13}
                scrollWheelZoom={false}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution="© OpenStreetMap"
                />

                <LocationMarker position={mapCenter} />

                {userLocation && (
                  <Marker position={userLocation} icon={userLocationIcon}>
                    <Popup>
                      <div className="text-xs font-medium">Your location</div>
                    </Popup>
                  </Marker>
                )}

                {!userLocation && searchedLocation && (
                  <Marker position={searchedLocation}>
                    <Popup>
                      <div className="text-xs font-medium">
                        {searchedLabel || "Searched area"}
                      </div>
                    </Popup>
                  </Marker>
                )}

                {visibleProviders.map((provider) => {
                  if (!provider.latitude || !provider.longitude) return null;

                  const location = [provider.latitude, provider.longitude];
                  const rating = getProviderRating(provider.id);
                  const verified = isVerified(provider.id);
                  const distLabel = formatDistance(provider.distance);

                  return (
                    <Marker key={provider.id} position={location}>
                      <Popup minWidth={180} maxWidth={220}>
                        <div className="p-1 max-w-[200px]">
                          <h3 className="font-semibold mb-1 truncate">
                            {provider.full_name}
                          </h3>

                          <div className="flex items-center gap-1 mb-1 flex-wrap">
                            {verified && (
                              <Badge className="bg-green-500 text-white text-xs">
                                Verified
                              </Badge>
                            )}
                            {distLabel && (
                              <Badge variant="secondary" className="text-xs">
                                {distLabel}
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-1 mb-2">
                            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                            <span className="text-sm">{rating.avg}</span>
                          </div>

                          <p className="text-xs text-gray-600 mb-2 truncate">
                            {provider.location}
                          </p>

                          <Link
                            to={createPageUrl(`ProviderProfile?id=${provider.id}`)}
                          >
                            <button className="text-xs bg-orange-500 text-white px-3 py-1 rounded w-full">
                              View Profile
                            </button>
                          </Link>
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}
              </MapContainer>
            </div>
          </div>

          {/* PROVIDER LIST */}
          <div className="space-y-4">
            <div className="card-dark p-3 sm:p-4">
              <div className="flex items-center justify-between mb-3 sm:mb-4">
                <h3 className="text-base sm:text-lg font-semibold text-white truncate">
                  {userLocation
                    ? "Nearest Providers"
                    : searchedLocation
                    ? `Providers near ${searchedLabel}`
                    : "All Providers"}
                </h3>
                {activeCenter && (
                  <span className="text-xs text-gray-500 flex-shrink-0 ml-2">
                    {visibleProviders.length} found
                  </span>
                )}
              </div>

              <div className="space-y-3 max-h-[320px] sm:max-h-[400px] lg:max-h-[500px] overflow-y-auto pr-1">
                {visibleProviders.slice(0, 20).map((provider) => {
                  const rating = getProviderRating(provider.id);
                  const verified = isVerified(provider.id);
                  const distLabel = formatDistance(provider.distance);

                  return (
                    <Link
                      key={provider.id}
                      to={createPageUrl(`ProviderProfile?id=${provider.id}`)}
                      className="block p-2.5 sm:p-3 rounded-xl bg-[#0A0E1A] hover:bg-[#151922]"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-[#FF6B3D] to-[#FF5722] flex items-center justify-center overflow-hidden flex-shrink-0">
                          {provider.avatar_url ? (
                            <img
                              src={provider.avatar_url}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-semibold text-black">
                              {provider.full_name?.charAt(0)}
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <h4 className="font-medium text-white truncate">
                              {provider.full_name}
                            </h4>

                            {verified && (
                              <Badge className="bg-green-500 text-white text-xs flex-shrink-0">
                                ✓
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-1 mt-1">
                            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                            <span className="text-sm text-white">{rating.avg}</span>
                          </div>

                          <div className="flex items-center gap-1 mt-1 min-w-0">
                            <MapPin className="w-3 h-3 text-gray-500 flex-shrink-0" />
                            <span className="text-xs text-gray-500 truncate">
                              {distLabel || provider.location || "Location not set"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}

                {visibleProviders.length === 0 && (
                  <p className="text-gray-500 text-sm text-center py-4">
                    {activeCenter
                      ? "No providers found in this range. Try a wider distance."
                      : "No providers found."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
