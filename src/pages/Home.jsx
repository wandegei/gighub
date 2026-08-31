import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "../utils";
import { supabase } from "@/lib/supabaseClient";

import {
  Search,
  ArrowRight,
  Shield,
  Wallet,
  Users,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Volume2,
  VolumeX,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import CategoryCard from "../components/categories/CategoryCard";

const SLIDE_INTERVAL_MS = 5000;

const slides = [
  {
    video:
      "https://cwvfozdugyzkzalbrhpo.supabase.co/storage/v1/object/public/main%20vedios/mechanics.mp4",
    title: "Find Skilled Professional mechanics",
    subtitle: "Connect with trusted service providers instantly",
  },
  {
    video:
      "https://cwvfozdugyzkzalbrhpo.supabase.co/storage/v1/object/public/main%20vedios/builder%20school.mp4",
    title: "Hire Builders For Any Project",
    subtitle: "Get quality work from verified professionals",
  },
  {
    video:
      "https://cwvfozdugyzkzalbrhpo.supabase.co/storage/v1/object/public/main%20vedios/monday%2024%208%202026/WhatsApp%20Video%202026-08-23%20at%203.18.09%20PM%20(1).mp4",
    title: "Professional Cleaning Services",
    subtitle: "Reliable cleaners ready to help",
  },
  {
    video:
      "https://cwvfozdugyzkzalbrhpo.supabase.co/storage/v1/object/public/main%20vedios/monday%2024%208%202026/WhatsApp%20Video%202026-08-23%20at%203.18.09%20PM%20(3).mp4",
    title: "Exceptional Beauty Services",
    subtitle: "Book experienced professionals near you",
  },
  {
    video:
      "https://cwvfozdugyzkzalbrhpo.supabase.co/storage/v1/object/public/main%20vedios/monday%2024%208%202026/WhatsApp%20Video%202026-08-23%20at%203.18.09%20PM%20(2).mp4",
    title: "Find Expert Commercial Cleaners",
    subtitle: "Book experienced professionals near you",
  },
  {
    video:
      "https://cwvfozdugyzkzalbrhpo.supabase.co/storage/v1/object/public/main%20vedios/monday%2024%208%202026/WhatsApp%20Video%202026-08-23%20at%203.18.09%20PM.mp4",
    title: "Medical Check-Up",
    subtitle: "Book experienced professionals near you",
  },
];

const features = [
  {
    icon: Shield,
    title: "Secure Escrow",
    description: "Your payment stays protected until the job is completed",
  },
  {
    icon: Users,
    title: "Verified Providers",
    description: "Connect with trusted professionals in your area",
  },
  {
    icon: Wallet,
    title: "Easy Payments",
    description: "Pay easily with secure mobile payment systems",
  },
];

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  const videoRefs = useRef([]);
  const intervalRef = useRef(null);

  /* LOAD CATEGORIES */
  useEffect(() => {
    let isMounted = true;

    const loadCategories = async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(8);

      if (!isMounted) return;
      if (error) console.error(error);
      setCategories(data || []);
      setLoading(false);
    };

    loadCategories();
    return () => {
      isMounted = false;
    };
  }, []);

  /* AUTO SLIDER */
  const startInterval = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
  }, []);

  useEffect(() => {
    startInterval();
    return () => clearInterval(intervalRef.current);
  }, [startInterval]);

  /* ONLY PLAY THE ACTIVE VIDEO — pause the rest to save bandwidth/battery */
  useEffect(() => {
    videoRefs.current.forEach((videoEl, index) => {
      if (!videoEl) return;
      if (index === currentSlide) {
        videoEl.currentTime = 0;
        videoEl.muted = isMuted;
        videoEl.play().catch(() => {
          // Autoplay with sound can still be blocked in some browsers —
          // fall back to muted so playback doesn't just stop.
          videoEl.muted = true;
          setIsMuted(true);
          videoEl.play().catch(() => {});
        });
      } else {
        videoEl.pause();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSlide]);

  /* Apply mute toggle to whichever video is currently playing */
  useEffect(() => {
    const activeVideo = videoRefs.current[currentSlide];
    if (activeVideo) activeVideo.muted = isMuted;
  }, [isMuted, currentSlide]);

  const toggleMute = () => setIsMuted((prev) => !prev);

  const goToSlide = (index) => {
    setCurrentSlide(index);
    startInterval(); // reset timer so it doesn't double-advance right after a manual click
  };

  const nextSlide = () => goToSlide((currentSlide + 1) % slides.length);
  const prevSlide = () =>
    goToSlide(currentSlide === 0 ? slides.length - 1 : currentSlide - 1);

  /* SEARCH */
  const handleSearch = () => {
    const query = searchQuery.trim();
    if (!query) return;
    window.location.href = createPageUrl(
      `Categories?search=${encodeURIComponent(query)}`
    );
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* HERO */}
      <section className="relative h-[90vh] overflow-hidden">
        {slides.map((slide, index) => (
          <video
            key={slide.video}
            ref={(el) => (videoRefs.current[index] = el)}
            src={slide.video}
            // Only the active/adjacent slides need to preload; the rest stay metadata-only
            preload={
              index === currentSlide ||
              index === (currentSlide + 1) % slides.length
                ? "auto"
                : "none"
            }
            loop
            muted={index === currentSlide ? isMuted : true}
            playsInline
            disablePictureInPicture
            aria-hidden={index !== currentSlide}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
              index === currentSlide ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}

        <div className="absolute inset-0 bg-black/40" />

        {/* HERO CONTENT */}
        <div className="relative z-10 h-full flex items-center justify-center">
          <div className="max-w-3xl text-center px-6">
            <h1 className="text-5xl font-bold text-white mb-6">
              {slides[currentSlide].title}
            </h1>
            <p className="text-xl text-gray-200 mb-10">
              {slides[currentSlide].subtitle}
            </p>

            {/* SEARCH */}
            <div className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto mb-8">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search services..."
                  className="bg-white text-black pl-12 h-14 rounded-xl"
                />
              </div>
              <Button
                onClick={handleSearch}
                className="h-14 px-8 bg-[#FF6633] hover:bg-[#ff5722]"
              >
                Search
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </div>

            {/* HERO BUTTONS */}
            <div className="flex justify-center gap-4 mb-8">
              <Link to={createPageUrl("Categories")}>
                <Button className="bg-[#FF6633] text-white px-6 py-3">
                  Find a Service
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* SLIDER ARROWS */}
        <button
          onClick={prevSlide}
          aria-label="Previous slide"
          className="absolute left-6 top-1/2 -translate-y-1/2 bg-black/40 p-3 rounded-full text-white"
        >
          <ChevronLeft size={26} />
        </button>
        <button
          onClick={nextSlide}
          aria-label="Next slide"
          className="absolute right-6 top-1/2 -translate-y-1/2 bg-black/40 p-3 rounded-full text-white"
        >
          <ChevronRight size={26} />
        </button>

        {/* MUTE / UNMUTE TOGGLE */}
        <button
          onClick={toggleMute}
          aria-label={isMuted ? "Unmute video" : "Mute video"}
          className="absolute bottom-6 right-6 bg-black/40 p-3 rounded-full text-white z-10"
        >
          {isMuted ? <VolumeX size={22} /> : <Volume2 size={22} />}
        </button>

        {/* SLIDE DOTS */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-10">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              aria-label={`Go to slide ${index + 1}`}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                index === currentSlide ? "bg-[#FF6633] w-6" : "bg-white/60"
              }`}
            />
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-16 bg-gray-100">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-white shadow-md rounded-2xl p-6 text-center"
              >
                <div className="w-14 h-14 rounded-2xl bg-[#FF6633]/10 flex items-center justify-center mx-auto mb-4">
                  <feature.icon className="w-7 h-7 text-[#FF6633]" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600 text-sm">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MAP SECTION */}
      <section className="py-16 bg-[#0A0E1A] text-white text-center">
        <h2 className="text-3xl font-bold mb-4">Find Professionals Near You</h2>
        <p className="text-gray-300 mb-6">Discover trusted providers on the map</p>
        <Link to={createPageUrl("MapSearch")}>
          <Button className="bg-[#FF6633]">
            <MapPin className="mr-2 w-4 h-4" />
            Open Map
          </Button>
        </Link>
      </section>

      {/* CATEGORIES */}
      <section className="py-16 bg-gray-100">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex justify-between mb-10">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">
                Browse Categories
              </h2>
              <p className="text-gray-600">Explore services from professionals</p>
            </div>
            <Link
              to={createPageUrl("Categories")}
              className="flex items-center gap-2 text-[#FF6633]"
            >
              View All <ChevronRight size={16} />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(8)].map((_, i) => (
                <div
                  key={i}
                  className="bg-white h-40 rounded-xl shadow animate-pulse"
                />
              ))}
            </div>
          ) : categories.length === 0 ? (
            <p className="text-gray-500 text-center py-10">
              No categories available right now — check back soon.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {categories.map((category) => (
                <CategoryCard key={category.id} category={category} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
