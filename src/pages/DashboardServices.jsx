import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import {
  Plus, Briefcase, Edit2, Trash2, Eye, EyeOff,
  Loader2, Upload, X, Search
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

export default function DashboardServices() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [paymentGateOpen, setPaymentGateOpen] = useState(false);

  const [selectedService, setSelectedService] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category_id: "",
    price: "",
    price_type: "fixed",
    delivery_days: "",
    deliverables: [],
    image_url: "",
  });

  const [newDeliverable, setNewDeliverable] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const { data: { user: userData } } = await supabase.auth.getUser();
    if (!userData) return;

    setUser(userData);

    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userData.id)
      .maybeSingle();

    if (profileData) {
      setProfile(profileData);

      const { data: svcs } = await supabase
        .from("services")
        .select("*")
        .eq("provider_id", profileData.id);

      setServices(svcs || []);
    }

    const { data: cats } = await supabase
      .from("categories")
      .select("*")
      .order("name", { ascending: true });

    setCategories(cats || []);
    setLoading(false);
  };

  // =========================
  // 🚨 PAYMENT GATE LOGIC
  // =========================
  const openDialog = (service = null) => {
    if (!profile?.is_verified_provider) {
      setPaymentGateOpen(true);
      return;
    }

    if (service) {
      setSelectedService(service);
      setFormData({
        title: service.title,
        description: service.description || "",
        category_id: service.category_id,
        price: service.price?.toString() || "",
        price_type: service.price_type || "fixed",
        delivery_days: service.delivery_days?.toString() || "",
        deliverables: service.deliverables || [],
        image_url: service.image_url || "",
      });
    } else {
      setSelectedService(null);
      setFormData({
        title: "",
        description: "",
        category_id: "",
        price: "",
        price_type: "fixed",
        delivery_days: "",
        deliverables: [],
        image_url: "",
      });
    }

    setDialogOpen(true);
  };

  // =========================
  // 💳 PAYMENT SUBMISSION
  // =========================
  const handlePaymentSubmitted = async () => {
    await supabase.from("payment_requests").insert({
      user_id: user.id,
      amount: 5000,
      status: "pending",
    });

    toast.success("Payment submitted. Waiting for approval.");
    setPaymentGateOpen(false);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);

    const fileName = `${Date.now()}_${file.name}`;

    const { error } = await supabase.storage
      .from("service-images")
      .upload(fileName, file);

    if (error) {
      toast.error("Image upload failed");
      setUploading(false);
      return;
    }

    const { data } = supabase.storage
      .from("service-images")
      .getPublicUrl(fileName);

    setFormData((p) => ({ ...p, image_url: data.publicUrl }));
    setUploading(false);
  };

  const handleSave = async () => {
    if (!formData.title || !formData.category_id || !formData.price || !formData.delivery_days) {
      toast.error("Fill all required fields");
      return;
    }

    setSaving(true);

    const payload = {
      ...formData,
      price: parseFloat(formData.price),
      delivery_days: parseInt(formData.delivery_days),
      provider_id: profile.id,
      provider_email: user.email,
      is_active: true,
    };

    if (selectedService) {
      await supabase.from("services").update(payload).eq("id", selectedService.id);
      toast.success("Updated");
    } else {
      await supabase.from("services").insert(payload);
      toast.success("Created");
    }

    setDialogOpen(false);
    setSaving(false);
    loadData();
  };

  const handleDelete = async () => {
    await supabase.from("services").delete().eq("id", selectedService.id);
    toast.success("Deleted");
    setDeleteDialogOpen(false);
    loadData();
  };

  const toggleActive = async (service) => {
    await supabase
      .from("services")
      .update({ is_active: !service.is_active })
      .eq("id", service.id);

    loadData();
  };

  const formatAmount = (amount) =>
    amount
      ? new Intl.NumberFormat("en-UG", {
          style: "currency",
          currency: "UGX",
        }).format(amount)
      : "Negotiable";

  const filtered = services.filter((s) =>
    s.title?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // =========================
  // LOADING / ACCESS CHECK
  // =========================
  if (loading) return <div className="p-6 text-white">Loading...</div>;

  if (!profile || profile.user_type !== "provider") {
    return (
      <div className="p-6 text-center text-white">
        Providers only
      </div>
    );
  }

  return (
    <div className="p-6">

      {/* HEADER */}
      <div className="flex justify-between mb-6">
        <h1 className="text-white text-2xl font-bold">Services</h1>

        <Button onClick={() => openDialog()} className="btn-primary">
          <Plus className="w-4 h-4 mr-2" />
          Add Service
        </Button>
      </div>

      {/* SEARCH */}
      <Input
        placeholder="Search..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="mb-6"
      />

      {/* SERVICES */}
      <div className="grid md:grid-cols-3 gap-4">
        {filtered.map((s) => (
          <div key={s.id} className="bg-[#1A1D2E] p-4 rounded-xl text-white">

            <h3 className="font-bold">{s.title}</h3>
            <p className="text-[#FF6633]">{formatAmount(s.price)}</p>

            <div className="flex gap-2 mt-3">
              <Button size="sm" onClick={() => openDialog(s)}>
                Edit
              </Button>

              <Button size="sm" onClick={() => toggleActive(s)}>
                {s.is_active ? "Hide" : "Show"}
              </Button>

              <Button
                size="sm"
                onClick={() => {
                  setSelectedService(s);
                  setDeleteDialogOpen(true);
                }}
                className="text-red-400"
              >
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* =========================
          💳 PAYMENT GATE
      ========================= */}
      {paymentGateOpen && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
          <div className="bg-[#1A1D2E] p-6 rounded-xl w-[90%] max-w-md text-white">

            <h2 className="text-xl font-bold mb-2">
              Unlock Service Posting
            </h2>

            <p className="text-gray-400 mb-4">
              Pay <span className="text-[#FF6633]">5,000 UGX</span> to continue.
            </p>

            <div className="bg-black p-3 rounded mb-4 text-sm">
              📞 Send to: 0700780088 <br />
              Name: Your App
            </div>

            <Button
              className="w-full btn-primary"
              onClick={handlePaymentSubmitted}
            >
              I Have Paid
            </Button>

            <Button
              variant="ghost"
              className="w-full mt-2"
              onClick={() => setPaymentGateOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* SIMPLE DIALOG PLACEHOLDER */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Service Form</DialogTitle>
          </DialogHeader>

          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogContent>
      </Dialog>

      {/* DELETE */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete?</AlertDialogTitle>
          </AlertDialogHeader>

          <AlertDialogAction onClick={handleDelete}>
            Yes Delete
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}