import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Ban, CheckCircle, Trash2, Search, Undo2, EyeOff } from "lucide-react";

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [users, setUsers] = useState([]);
  const [services, setServices] = useState([]);

  const [search, setSearch] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  // tracks which row/action is in-flight, e.g. "ban-123", so we can disable just that button
  const [pendingAction, setPendingAction] = useState(null);

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) return (window.location.href = "/");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("user_type")
        .eq("user_id", user.id)
        .single();

      if (profileError || profile?.user_type !== "admin") {
        window.location.href = "/";
        return;
      }

      setIsAdmin(true);
      await loadData();
    } catch (err) {
      console.error(err);
      window.location.href = "/";
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    const [{ data: usersData, error: usersError }, { data: servicesData, error: servicesError }] =
      await Promise.all([
        supabase.from("profiles").select("*"),
        supabase.from("services").select("*"),
      ]);

    if (usersError || servicesError) {
      setErrorMsg(usersError?.message || servicesError?.message || "Failed to load data.");
      return;
    }

    setUsers(usersData || []);
    setServices(servicesData || []);
  };

  // Generic runner: guards against double-clicks, surfaces errors, refreshes on success
  const runAction = async (key, fn, { confirmMsg } = {}) => {
    if (pendingAction) return; // an action is already in flight
    if (confirmMsg && !window.confirm(confirmMsg)) return;

    setPendingAction(key);
    setErrorMsg("");
    try {
      const { error } = await fn();
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || "Something went wrong.");
    } finally {
      setPendingAction(null);
    }
  };

  // ================= USERS =================

  const approveProvider = (id) =>
    runAction(`approve-${id}`, () =>
      supabase.from("profiles").update({ is_approved: true }).eq("id", id)
    );

  const toggleBanUser = (id, isBanned) =>
    runAction(
      `ban-${id}`,
      () => supabase.from("profiles").update({ is_banned: !isBanned }).eq("id", id),
      { confirmMsg: isBanned ? "Unban this user?" : "Ban this user? They will lose access." }
    );

  const deleteUser = (id) =>
    runAction(
      `delete-${id}`,
      () => supabase.from("profiles").update({ is_deleted: true }).eq("id", id),
      { confirmMsg: "Delete this user? This can be undone by an admin from the database if needed." }
    );

  // ================= SERVICES =================

  const approveService = (id) =>
    runAction(`approve-svc-${id}`, () =>
      supabase.from("services").update({ status: "approved", is_active: true }).eq("id", id)
    );

  const toggleHideService = (id, isActive) =>
    runAction(`hide-svc-${id}`, () =>
      supabase.from("services").update({ is_active: !isActive }).eq("id", id)
    );

  const deleteService = (id) =>
    runAction(
      `delete-svc-${id}`,
      () => supabase.from("services").delete().eq("id", id),
      { confirmMsg: "Permanently delete this service? This cannot be undone." }
    );

  const filteredUsers = users
    .filter((u) => !u.is_deleted)
    .filter((u) => u.full_name?.toLowerCase().includes(search.toLowerCase()));

  const filteredServices = services.filter((s) =>
    s.title?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="p-10 text-white flex items-center gap-2">
        <Loader2 className="animate-spin" /> Loading admin panel...
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="p-6 space-y-6">
      {/* HEADER */}
      <div>
        <h1 className="text-3xl font-bold text-white">Admin Moderation Panel</h1>
        <p className="text-gray-400">Manage users, services, and platform activity</p>
      </div>

      {errorMsg && (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      )}

      {/* SEARCH */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-3 text-gray-500" />
        <Input
          placeholder="Search users or services..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* STATS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><p>Total Users</p><h2>{users.length}</h2></CardContent></Card>
        <Card><CardContent className="p-4"><p>Providers Pending</p><h2>{users.filter(u => !u.is_approved && u.user_type === 'provider').length}</h2></CardContent></Card>
        <Card><CardContent className="p-4"><p>Total Services</p><h2>{services.length}</h2></CardContent></Card>
        <Card><CardContent className="p-4"><p>Pending Services</p><h2>{services.filter(s => s.status === 'pending').length}</h2></CardContent></Card>
      </div>

      {/* TABS */}
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
        </TabsList>

        {/* USERS TAB */}
        <TabsContent value="users">
          <div className="space-y-2">
            {filteredUsers.map((u) => (
              <div key={u.id} className="flex justify-between items-center p-3 bg-[#1A1D2E] rounded-lg">
                <div>
                  <p className="text-white">{u.full_name}</p>
                  <div className="flex gap-2 mt-1">
                    <Badge>{u.user_type}</Badge>
                    {u.is_banned && <Badge variant="destructive">Banned</Badge>}
                    {!u.is_approved && u.user_type === 'provider' && (
                      <Badge variant="secondary">Pending Approval</Badge>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  {!u.is_approved && u.user_type === 'provider' && (
                    <Button
                      size="sm"
                      disabled={pendingAction === `approve-${u.id}`}
                      onClick={() => approveProvider(u.id)}
                    >
                      {pendingAction === `approve-${u.id}`
                        ? <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        : <CheckCircle className="w-4 h-4 mr-1" />} Approve
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={pendingAction === `ban-${u.id}`}
                    onClick={() => toggleBanUser(u.id, u.is_banned)}
                    title={u.is_banned ? "Unban" : "Ban"}
                  >
                    {pendingAction === `ban-${u.id}`
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : u.is_banned ? <Undo2 className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pendingAction === `delete-${u.id}`}
                    onClick={() => deleteUser(u.id)}
                    title="Delete"
                  >
                    {pendingAction === `delete-${u.id}`
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : <Trash2 className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
            ))}
            {filteredUsers.length === 0 && (
              <p className="text-gray-500 text-sm">No users match your search.</p>
            )}
          </div>
        </TabsContent>

        {/* SERVICES TAB */}
        <TabsContent value="services">
          <div className="space-y-2">
            {filteredServices.map((s) => (
              <div key={s.id} className="flex justify-between items-center p-3 bg-[#1A1D2E] rounded-lg">
                <div>
                  <p className="text-white">{s.title}</p>
                  <div className="flex gap-2 mt-1">
                    <Badge>{s.status}</Badge>
                    {!s.is_active && <Badge variant="secondary">Hidden</Badge>}
                  </div>
                </div>

                <div className="flex gap-2">
                  {s.status === "pending" && (
                    <Button
                      size="sm"
                      disabled={pendingAction === `approve-svc-${s.id}`}
                      onClick={() => approveService(s.id)}
                    >
                      {pendingAction === `approve-svc-${s.id}`
                        ? <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        : <CheckCircle className="w-4 h-4 mr-1" />} Approve
                    </Button>
                  )}

                  {s.status === "approved" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pendingAction === `hide-svc-${s.id}`}
                      onClick={() => toggleHideService(s.id, s.is_active)}
                      title={s.is_active ? "Hide" : "Unhide"}
                    >
                      {pendingAction === `hide-svc-${s.id}`
                        ? <Loader2 className="w-4 h-4 animate-spin" />
                        : s.is_active ? <EyeOff className="w-4 h-4" /> : <Undo2 className="w-4 h-4" />}
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={pendingAction === `delete-svc-${s.id}`}
                    onClick={() => deleteService(s.id)}
                    title="Delete permanently"
                  >
                    {pendingAction === `delete-svc-${s.id}`
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : <Trash2 className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
            ))}
            {filteredServices.length === 0 && (
              <p className="text-gray-500 text-sm">No services match your search.</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}