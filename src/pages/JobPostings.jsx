import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { supabase } from "@/lib/supabaseClient";
import { Plus, Briefcase, MapPin, Calendar, DollarSign, Search, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from 'date-fns';

export default function JobPostings() {
  const [postings, setPostings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [budgetFilter, setBudgetFilter] = useState('all');
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);

  // Shared styling for dropdown options — explicit light text against the
  // dark SelectContent background, plus a visible hover/focus/selected state
  // (previously items had no explicit text color and were nearly invisible).
  const selectItemClass =
    "text-gray-200 focus:bg-[#FF6B3D]/20 focus:text-white data-[state=checked]:text-white data-[state=checked]:bg-[#1E2430] cursor-pointer";

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setLoadError('');

      // ---------- GET AUTH USER ----------
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
      if (authError || !authUser) {
        console.error("Auth error:", authError);
        setLoading(false);
        return;
      }
      setUser(authUser);

      // ---------- LOAD PROFILE ----------
      // Matched by user_id (the actual foreign key), matching the pattern
      // used everywhere else in the app — matching by email was fragile
      // and inconsistent with the rest of the codebase.
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (profileError) console.error("Profile load error:", profileError);
      if (profileData) setProfile(profileData);

      // ---------- LOAD JOBS & CATEGORIES ----------
      const [jobsRes, categoriesRes] = await Promise.all([
        supabase
          .from('jobs')
          .select('*')
          .in('status', ['pending', 'funding', 'in_progress'])
          .order('created_at', { ascending: false }),
        supabase
          .from('categories')
          .select('*')
          .order('name', { ascending: true })
      ]);

      // Previously only `.data` was checked — a failed query here silently
      // rendered an empty page with no error at all.
      if (jobsRes.error) console.error("Jobs load error:", jobsRes.error);
      if (categoriesRes.error) console.error("Categories load error:", categoriesRes.error);

      const firstError = jobsRes.error || categoriesRes.error;
      if (firstError) setLoadError(firstError.message);

      setPostings(jobsRes.data || []);
      setCategories(categoriesRes.data || []);

    } catch (error) {
      console.error("Load data error:", error);
      setLoadError(error.message || "Something went wrong loading job postings.");
    } finally {
      setLoading(false);
    }
  };

  const getCategory = (id) => categories.find(c => c.id === id);

  const formatBudget = (min, max) => {
    if (!min && !max) return 'Budget not specified';
    if (!max) return `From UGX ${min.toLocaleString()}`;
    return `UGX ${min.toLocaleString()} - ${max.toLocaleString()}`;
  };

  const filteredPostings = postings.filter(posting => {
    const matchesSearch = posting.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          posting.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || posting.category_id === categoryFilter;
    const matchesBudget = budgetFilter === 'all' ||
                         (budgetFilter === 'low' && posting.budget_max && posting.budget_max < 500000) ||
                         (budgetFilter === 'mid' && posting.budget_min && posting.budget_min >= 500000 && posting.budget_max && posting.budget_max < 2000000) ||
                         (budgetFilter === 'high' && posting.budget_min && posting.budget_min >= 2000000);

    return matchesSearch && matchesCategory && matchesBudget;
  });

  return (
    <div className="min-h-screen py-6 sm:py-8 lg:py-12">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-2">Job Postings</h1>
            <p className="text-[#FF6B3D] text-sm sm:text-base">Browse open jobs and apply with your proposal</p>
          </div>
          {profile?.user_type === 'client' && (
            <Link to={createPageUrl('PostJob')}>
              <Button className="btn-primary w-full sm:w-auto">
                <Plus className="w-4 h-4 mr-2" />
                Post a Job
              </Button>
            </Link>
          )}
        </div>

        {loadError && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="w-4 h-4" />
            <AlertDescription>Couldn't load job postings: {loadError}</AlertDescription>
          </Alert>
        )}

        {/* Filters */}
        <div className="card-dark p-3 sm:p-4 mb-6">
          <div className="flex flex-col lg:flex-row gap-3 sm:gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search jobs..."
                className="input-dark pl-12"
              />
            </div>

            <div className="grid grid-cols-2 lg:flex gap-3">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="input-dark w-full lg:w-[200px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent className="bg-[#151922] border-[#1E2430] max-h-72">
                  <SelectItem value="all" className={selectItemClass}>All Categories</SelectItem>
                  {categories.map(cat => (
                    <SelectItem key={cat.id} value={cat.id} className={selectItemClass}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={budgetFilter} onValueChange={setBudgetFilter}>
                <SelectTrigger className="input-dark w-full lg:w-[180px]">
                  <SelectValue placeholder="Budget" />
                </SelectTrigger>
                <SelectContent className="bg-[#151922] border-[#1E2430]">
                  <SelectItem value="all" className={selectItemClass}>All Budgets</SelectItem>
                  <SelectItem value="low" className={selectItemClass}>&lt; 500K</SelectItem>
                  <SelectItem value="mid" className={selectItemClass}>500K - 2M</SelectItem>
                  <SelectItem value="high" className={selectItemClass}>&gt; 2M</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Results */}
        <p className="text-white mb-6 text-sm sm:text-base">{filteredPostings.length} jobs found</p>

        {loading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="card-dark p-6 animate-pulse">
                <div className="h-6 bg-[#1E2430] rounded w-3/4 mb-4" />
                <div className="h-4 bg-[#1E2430] rounded w-full mb-2" />
                <div className="h-4 bg-[#1E2430] rounded w-2/3" />
              </div>
            ))}
          </div>
        ) : filteredPostings.length > 0 ? (
          <div className="space-y-4">
            {filteredPostings.map(posting => {
              const category = getCategory(posting.category_id);
              return (
                <Link
                  key={posting.id}
                  to={createPageUrl(`JobPostingDetail?id=${posting.id}`)}
                  className="card-dark p-4 sm:p-6 block hover:border-[#FF6B3D]/50 transition-all"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#FF6B3D] to-[#FF5722] flex items-center justify-center flex-shrink-0">
                          <Briefcase className="w-6 h-6" style={{ color: 'black' }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-lg sm:text-xl font-semibold text-white mb-2 hover:text-[#FF6B3D] transition-colors truncate">
                            {posting.title}
                          </h3>
                          <p className="text-white line-clamp-2 mb-3">{posting.description}</p>

                          <div className="flex flex-wrap gap-3 text-sm">
                            {category && (
                              <Badge className="bg-[#FF6B3D]/10 text-[#FF6B3D] border-[#FF6B3D]/30">
                                {category.name}
                              </Badge>
                            )}
                            {posting.location && (
                              <span className="flex items-center gap-1 text-white">
                                <MapPin className="w-4 h-4 flex-shrink-0" />
                                {posting.location}
                              </span>
                            )}
                            {posting.deadline && (
                              <span className="flex items-center gap-1 text-white">
                                <Calendar className="w-4 h-4 flex-shrink-0" />
                                {format(new Date(posting.deadline), 'MMM d, yyyy')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="text-left lg:text-right flex-shrink-0">
                      <div className="flex items-center gap-2 text-[#FF6B3D] font-semibold mb-2">
                        <DollarSign className="w-5 h-5 flex-shrink-0" />
                        <span className="text-base sm:text-lg">{formatBudget(posting.budget_min, posting.budget_max)}</span>
                      </div>
                      <p className="text-sm text-gray-500">Posted {format(new Date(posting.created_at), 'MMM d')}</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="card-dark p-8 sm:p-12 text-center">
            <Briefcase className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">No jobs found</h3>
            <p className="text-gray-500">Try adjusting your filters</p>
          </div>
        )}
      </div>
    </div>
  );
}
