"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Share2,
  Globe,
  Ellipsis,
  LogOut,
  Sun,
  Moon,
  Check,
  Trash2,
  Search,
  BookOpen,
  UploadCloud,
  ArrowRight,
  MessageSquare,
  Zap,
} from "lucide-react";
import { useReviewStore } from "@/store/useReviewStore";
import { TesseractMark } from "@/components/common/Logo";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import { Project } from "@/types";
import { ProjectPunchlistDrawer } from "@/components/dashboard/ProjectPunchlistDrawer";
import { StudioUpgradeModal } from "@/components/dashboard/StudioUpgradeModal";
import { WebsiteCardPreview } from "@/components/dashboard/WebsiteCardPreview";
import { DashboardTour } from "@/components/dashboard/DashboardTour";
import { AppSidebar } from "@/components/common/AppSidebar";
import { StarBorder } from "@/components/common/StarBorder";
import { DeleteButton } from "@/components/common/DeleteButton";
import { useTheme } from "@/lib/theme";
import { reviewErrorMessage } from "@/lib/reviews/client";

export default function DashboardPage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { theme, isDay } = useTheme();
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [onboardingFirmInput, setOnboardingFirmInput] = useState("");
  const [selectedPunchlistProject, setSelectedPunchlistProject] = useState<Project | null>(null);

  const [quickUrl, setQuickUrl] = useState("");
  const [agencyInput, setAgencyInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "signed_off">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadProjects, setReloadProjects] = useState(0);
  const [isCreating, setIsCreating] = useState(false);

  const { projects, createProject, deleteProject, loadProjects, isPro: isUserPro } = useReviewStore();

  useEffect(() => {
    let isCancelled = false;

    const verifyAuth = async () => {
      // 1. Check guest bypass
      const isGuest =
        typeof window !== "undefined" &&
        (localStorage.getItem("cyath_guest_session") === "true" ||
          new URLSearchParams(window.location.search).get("demo") === "true");

      if (isGuest) {
        if (!isCancelled) {
          setCurrentUser({
            id: "guest-user",
            email: "guest@cyath.space",
            user_metadata: { agency_name: "Studio" },
            app_metadata: {},
            aud: "authenticated",
            created_at: new Date().toISOString(),
          } as User);
          setAgencyInput("Studio");
        }
        return;
      }

      // 2. Check cached session first for instant response
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user && !isCancelled) {
        setCurrentUser(session.user);
        const userFirm = session.user.user_metadata?.agency_name;
        if (!userFirm) {
          setShowOnboardingModal(true);
          setAgencyInput("Studio");
        } else {
          setAgencyInput(userFirm);
        }
        return;
      }

      // 3. Fallback to getUser() verification
      const { data: { user } } = await supabase.auth.getUser();
      if (user && !isCancelled) {
        setCurrentUser(user);
        const userFirm = user.user_metadata?.agency_name;
        if (!userFirm) {
          setShowOnboardingModal(true);
          setAgencyInput("Studio");
        } else {
          setAgencyInput(userFirm);
        }
        return;
      }

      // 4. Truly not authenticated: clear stale auth flags to prevent infinite redirect loops
      if (!isCancelled) {
        if (typeof window !== "undefined") {
          localStorage.removeItem("cyath_auth_active");
          localStorage.removeItem("cyath_guest_session");
        }
        router.replace("/login");
      }
    };

    verifyAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (isCancelled) return;
      if (event === "SIGNED_OUT") {
        if (typeof window !== "undefined") {
          localStorage.removeItem("cyath_auth_active");
          localStorage.removeItem("cyath_guest_session");
        }
        router.replace("/login");
      } else if (session?.user) {
        setCurrentUser(session.user);
      }
    });

    return () => {
      isCancelled = true;
      subscription.unsubscribe();
    };
  }, [router, supabase]);

  const userProjects = projects;
  const canCreateNewCanvas = isUserPro || userProjects.length < 1;

  useEffect(() => {
    if (!currentUser || currentUser.id === "guest-user") return;
    const controller = new AbortController();
    const load = () => {
      void loadProjects(controller.signal).then(() => setLoadError("")).catch(error => {
        if (!controller.signal.aborted) setLoadError(reviewErrorMessage(error));
      });
    };
    load();
    window.addEventListener("focus", load);
    return () => {
      controller.abort();
      window.removeEventListener("focus", load);
    };
  }, [currentUser, loadProjects, reloadProjects]);

  function canStartReview() {
    if (!currentUser || currentUser.id === "guest-user") {
      localStorage.removeItem("cyath_guest_session");
      router.push("/login");
      return false;
    }
    if (!canCreateNewCanvas) {
      setShowUpgradeModal(true);
      return false;
    }
    return !isCreating;
  }

  async function openNewReview(title: string, target: string, type: Project["assetType"]) {
    const agency = agencyInput.trim() || (currentUser?.user_metadata?.agency_name as string) || "Studio";
    const id = await createProject(title, target, agency, type);
    setQuickUrl("");
    router.push("/r/" + id);
  }

  const handleQuickUrlSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!quickUrl.trim() || !canStartReview()) return;
    setActionError("");
    setIsCreating(true);
    try {
      const input = quickUrl.trim();
      const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : "https://" + input);
      if (url.protocol !== "https:" || url.username || url.password || url.port) {
        throw new Error("Enter an HTTPS website URL without embedded credentials or a custom port.");
      }
      await openNewReview(url.hostname.replace(/^www\./, ""), url.href, "url");
    } catch (error) {
      setActionError(error instanceof TypeError ? "Enter a valid website URL." : reviewErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !canStartReview()) return;
    setActionError("");
    if (file.size > 2 * 1024 * 1024) {
      setActionError("Choose an image or PDF of 2 MB or less.");
      return;
    }
    setIsCreating(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read the file. Try again."));
        reader.readAsDataURL(file);
      });
      await openNewReview(file.name.replace(/\.[^/.]+$/, "").slice(0, 180), dataUrl,
        file.type === "application/pdf" ? "pdf" : "image");
    } catch (error) {
      setActionError(reviewErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenName = onboardingFirmInput.trim() || "Studio";
    setAgencyInput(chosenName);
    if (currentUser) {
      setCurrentUser({
        ...currentUser,
        user_metadata: {
          ...currentUser.user_metadata,
          agency_name: chosenName,
        },
      });
      try {
        await supabase.auth.updateUser({
          data: { agency_name: chosenName },
        });
      } catch { }
    }
    localStorage.setItem("cyath_agency_name", chosenName);
    setShowOnboardingModal(false);
  };

  const filteredProjects = useMemo(() => {
    return userProjects.filter((p) => {
      if (!p) return false;
      const titleMatch = (p.title || "").toLowerCase().includes(searchQuery.toLowerCase());
      const urlMatch = (p.targetUrl || "").toLowerCase().includes(searchQuery.toLowerCase());
      const statusMatch =
        statusFilter === "all"
          ? true
          : statusFilter === "signed_off"
          ? p.isApproved
          : !p.isApproved;
      return (titleMatch || urlMatch) && statusMatch;
    });
  }, [userProjects, searchQuery, statusFilter]);

  const handleCopyLink = async (shareId: string) => {
    try {
      await navigator.clipboard.writeText(new URL("/r/" + shareId, window.location.origin).href);
      setCopiedId(shareId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setActionError("Could not copy the review link. Open the review and copy its address.");
    }
  };

  const getCanvasHref = (project: Project) => "/r/" + project.shareId;

  // Total active notes across all user projects
  const totalNotesCount = useMemo(() => {
    return userProjects.reduce((acc, p) => {
      if (!p || !Array.isArray(p.pins)) return acc;
      const unres = p.pins.filter(Boolean).filter((pin) => pin.status !== "resolved").length;
      return acc + unres;
    }, 0);
  }, [userProjects]);

  const handleNavigate = (e: React.MouseEvent, path: string) => {
    if (typeof window !== "undefined" && window.location.pathname === path) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    const mainEl = document.querySelector("main");
    if (mainEl) {
      mainEl.classList.remove("page-enter");
      mainEl.classList.add("page-exit");
      setTimeout(() => {
        router.push(path);
      }, 130);
    } else {
      router.push(path);
    }
  };

  return (
    <div
      className={`min-h-screen font-sans flex flex-col md:flex-row transition-colors duration-200 selection:bg-stone-300 selection:text-black ${
        isDay ? "bg-[#FBF9F4] text-[#1C1917]" : "bg-[#000000] text-white"
      }`}
    >
      {/* Shared Persistent Left Sidebar */}
      <AppSidebar
        activeItem="projects"
        onNewReviewClick={() => {
          if (canStartReview()) document.getElementById("tour-create-card")
            ?.querySelector<HTMLInputElement>("input[type=url], input[type=text]")?.focus();
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/avif,application/pdf"
        className="hidden"
        onChange={handleFileUpload}
      />

      {/* Main Stream Area — Elevated with Harvey AI Inspired Spatial Structure */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto relative page-enter">
        {/* Subtle Depth Background Lighting */}
        <div className="absolute top-0 inset-x-0 h-96 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/[0.04] via-transparent to-transparent pointer-events-none" />

        <div className="max-w-6xl w-full mx-auto px-6 py-8 space-y-8 flex-1 relative z-10">
          {/* Workspace Title & Telemetry Header (Harvey AI Style) */}
          <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b ${
            isDay ? "border-stone-200" : "border-white/[0.08]"
          }`}>
            <div>
              <h1
                className={`text-3xl sm:text-4xl lg:text-5xl font-serif font-medium tracking-tight ${
                  isDay ? "text-stone-900" : "text-white"
                }`}
                style={{ fontFamily: "var(--font-serif, 'Oranienbaum', Georgia, serif)" }}
              >
                Projects
              </h1>
            </div>

            {/* Quick Monochrome Telemetry Badges & Alluring Upgrade Button */}
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
              <span
                className={`px-4 py-2 rounded-full border transition-colors ${
                  isDay
                    ? "border-stone-300 bg-stone-200/80 text-stone-900 font-medium"
                    : "border-white/15 bg-white/[0.06] text-zinc-100"
                }`}
              >
                {userProjects.length} Active {userProjects.length === 1 ? "Review" : "Reviews"}
              </span>
              <span
                className={`px-4 py-2 rounded-full border transition-colors ${
                  isDay
                    ? "border-stone-300 bg-stone-200/80 text-stone-900 font-medium"
                    : "border-white/15 bg-white/[0.06] text-zinc-100"
                }`}
              >
                {totalNotesCount} Open {totalNotesCount === 1 ? "Note" : "Notes"}
              </span>
              <span
                className={`px-3 py-1.5 rounded-full text-xs font-mono border ${
                  isDay
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 font-semibold"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-semibold"
                }`}
              >
                Pro Unlocked (Free)
              </span>
            </div>
          </div>

          {/* Elevated Intake Bar with StarBorder Travelling Starlight Animation */}
          <StarBorder
            id="tour-create-card"
            color={isDay ? "rgba(28, 25, 23, 0.45)" : "rgba(255, 255, 255, 0.85)"}
            speed="6s"
          >
            <div
              className={`border rounded-2xl p-5 transition-all shadow-xl relative overflow-hidden ${
                isDay
                  ? "bg-white border-stone-200 shadow-stone-200/50"
                  : "bg-[#0a0a0d] border-white/[0.12] shadow-[0_10px_35px_rgba(0,0,0,0.6)]"
              }`}
            >
              <form onSubmit={handleQuickUrlSubmit} className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <Globe className={`w-4 h-4 shrink-0 ${isDay ? "text-stone-500" : "text-zinc-400"}`} />
                  <input
                    type="text"
                    value={quickUrl}
                    onChange={(e) => setQuickUrl(e.target.value)}
                    placeholder="Paste any live website URL to start review (e.g. preview.acmecorp.com)..."
                    className={`w-full bg-transparent text-sm outline-none font-sans ${
                      isDay
                        ? "text-stone-900 placeholder:text-stone-400"
                        : "text-white placeholder:text-zinc-400"
                    }`}
                  />
                </div>

                <div
                  className={`flex items-center justify-between pt-3 border-t ${
                    isDay ? "border-stone-200" : "border-white/[0.08]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <label
                      className={`text-[11px] font-mono px-3 py-1.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-2 active:scale-[0.96] ${
                        isDay
                          ? "border-stone-300 text-stone-700 hover:text-stone-950 hover:bg-stone-100"
                          : "border-white/15 hover:border-white/30 text-zinc-300 hover:text-white"
                      }`}
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Upload Image or PDF</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/gif,image/webp,image/avif,application/pdf"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={!quickUrl.trim() || isCreating}
                    className={`px-4 py-2 rounded-xl text-xs font-mono font-medium transition-all duration-150 active:scale-[0.96] flex items-center gap-2 cursor-pointer ${
                      quickUrl.trim()
                        ? isDay
                          ? "bg-stone-900 text-white hover:bg-stone-800 shadow-sm"
                          : "bg-white text-black hover:bg-zinc-200 shadow-sm"
                        : isDay
                        ? "bg-stone-200 text-stone-400 cursor-not-allowed"
                        : "bg-white/5 text-zinc-600 cursor-not-allowed"
                    }`}
                  >
                    <span>{isCreating ? "Creating review…" : "Start Review"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            </div>
          </StarBorder>
          {(loadError || actionError) && <div role="alert" className="space-y-2 text-sm text-red-500">
            <p>{actionError || loadError}</p>
            {loadError && <button type="button" className="underline" onClick={() => setReloadProjects(value => value + 1)}>Reload reviews</button>}
          </div>}

          {/* Search & Filter Strip */}
          <div
            id="tour-projects-section"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2"
          >
            <div className="flex items-center gap-2.5">
              <span className={`font-sans font-semibold text-sm ${isDay ? "text-stone-900" : "text-white"}`}>
                Review Canvases
              </span>
              <span className={`text-xs font-mono px-2 py-0.5 rounded-full border ${
                isDay
                  ? "border-stone-300 bg-stone-200/80 text-stone-800 font-semibold"
                  : "border-white/10 bg-white/5 text-zinc-300"
              }`}>
                {filteredProjects.length}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${
                  isDay ? "bg-white border-stone-200 text-stone-900" : "bg-white/[0.04] border-white/10 text-zinc-200"
                }`}
              >
                <Search className="w-3.5 h-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by title or url..."
                  className="bg-transparent outline-none text-xs w-40 placeholder:text-zinc-400 font-sans"
                />
              </div>

              <div className={`flex items-center p-0.5 rounded-xl border ${isDay ? "border-stone-200 bg-stone-100" : "border-white/10 bg-white/[0.04]"}`}>
                <button
                  onClick={() => setStatusFilter("all")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all duration-150 cursor-pointer active:scale-[0.96] ${
                    statusFilter === "all"
                      ? isDay
                        ? "bg-white text-black font-semibold shadow-xs"
                        : "bg-white text-black font-semibold"
                      : isDay
                      ? "text-stone-600 hover:text-stone-900"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setStatusFilter("active")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all duration-150 cursor-pointer active:scale-[0.96] ${
                    statusFilter === "active"
                      ? isDay
                        ? "bg-white text-black font-semibold shadow-xs"
                        : "bg-white text-black font-semibold"
                      : isDay
                      ? "text-stone-600 hover:text-stone-900"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Active
                </button>
                <button
                  onClick={() => setStatusFilter("signed_off")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all duration-150 cursor-pointer active:scale-[0.96] ${
                    statusFilter === "signed_off"
                      ? isDay
                        ? "bg-white text-black font-semibold shadow-xs"
                        : "bg-white text-black font-semibold"
                      : isDay
                      ? "text-stone-600 hover:text-stone-900"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Approved
                </button>
              </div>
            </div>
          </div>

          {/* Card Format with Previews (Harvey AI Inspired) */}
          {filteredProjects.length === 0 ? (
            <div
              className={`border rounded-2xl p-14 text-center transition-colors ${
                isDay ? "border-stone-200 bg-white" : "border-white/[0.08] bg-[#0a0a0c]"
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 mx-auto flex items-center justify-center text-zinc-400 mb-3">
                <Globe className="w-5 h-5" />
              </div>
              <h3 className="font-sans font-semibold text-base mb-1">No reviews found</h3>
              <p className={`text-xs max-w-sm mx-auto mb-5 ${isDay ? "text-stone-500" : "text-zinc-500"}`}>
                Paste a website URL above or drop an image or PDF to start your first review.
              </p>
              <button
                onClick={() => {
                  if (!canCreateNewCanvas) {
                    setShowUpgradeModal(true);
                  } else {
                    fileInputRef.current?.click();
                  }
                }}
                className="px-4 py-2 bg-white text-black text-xs font-mono font-medium rounded-xl hover:bg-zinc-200 transition-all active:scale-[0.96] cursor-pointer"
              >
                + New Review
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProjects.map((project) => {
                const pins = Array.isArray(project.pins) ? project.pins.filter(Boolean) : [];
                const openPins = pins.filter(pin => pin.status !== "resolved").length;
                const isPdf = project.assetType === "pdf";
                const isImage = project.assetType === "image";
                const status = project.isApproved ? "Approved" : "In review";
                const cardAction = `flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-sm focus-visible:outline-2 ${
                  isDay ? "hover:bg-stone-100" : "hover:bg-white/10"
                }`;

                return (
                  <article key={project.id} className={`relative rounded-xl border transition-colors focus-within:ring-1 ${
                    isDay ? "border-stone-300 bg-white hover:border-stone-500 focus-within:ring-stone-800"
                      : "border-white/15 bg-[#111111] hover:border-white/40 focus-within:ring-white/80"
                  }`}>
                    <Link href={getCanvasHref(project)} prefetch={true}
                      className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2">
                      <div className={`relative aspect-[16/10] overflow-hidden rounded-t-[0.6875rem] ${
                        isDay ? "bg-stone-100" : "bg-zinc-900"
                      }`}>
                        {isImage ? (
                          // The uploaded asset is a data URL.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={project.targetUrl} alt="" className="size-full object-cover object-top" />
                        ) : isPdf ? (
                          <iframe
                            src={`${project.targetUrl}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
                            title={`Preview of ${project.title}`}
                            tabIndex={-1}
                            className="pointer-events-none h-[355%] w-[355%] origin-top-left scale-[0.2817] border-none"
                          />
                        ) : (
                          <WebsiteCardPreview key={project.targetUrl} title={project.title} targetUrl={project.targetUrl} isDay={isDay} />
                        )}
                      </div>
                      <div className="space-y-1 px-4 py-3">
                        <h4 className="wrap-anywhere font-serif text-2xl leading-tight">{project.title}</h4>
                        <p className={`flex flex-wrap gap-x-2 text-sm ${isDay ? "text-stone-600" : "text-zinc-400"}`}>
                          <span>{status}</span>
                          {openPins > 0 && <span>· {openPins} open {openPins === 1 ? "note" : "notes"}</span>}
                        </p>
                      </div>
                    </Link>
                    <details name="review-card-actions" className="absolute end-2 top-2 z-10 open:z-20" onKeyDown={event => {
                      if (event.key !== "Escape" || !event.currentTarget.open || event.target instanceof HTMLElement && event.target.closest("dialog")) return;
                      event.currentTarget.open = false;
                      event.currentTarget.querySelector("summary")?.focus();
                    }}>
                      <summary aria-label={`Actions for ${project.title}`} title="Review actions"
                        className={`grid size-10 cursor-pointer list-none place-items-center rounded-lg focus-visible:outline-2 [&::-webkit-details-marker]:hidden ${
                          isDay ? "bg-white text-stone-950 hover:bg-stone-100" : "bg-neutral-950 text-white hover:bg-zinc-800"
                        }`}>
                        <Ellipsis aria-hidden="true" className="size-5" />
                      </summary>
                      <div className={`absolute end-0 top-full mt-1 w-44 rounded-lg border p-1 shadow-lg ${
                        isDay ? "border-stone-200 bg-white" : "border-white/20 bg-[#171717]"
                      }`}>
                        <button type="button" className={cardAction} onClick={event => {
                          const disclosure = event.currentTarget.closest("details");
                          disclosure?.querySelector("summary")?.focus();
                          if (disclosure) disclosure.open = false;
                          setSelectedPunchlistProject(project);
                        }}>
                          <MessageSquare aria-hidden="true" className="size-4" />
                          Notes ({pins.length})
                        </button>
                        <button type="button" className={cardAction} onClick={() => void handleCopyLink(project.shareId)}>
                          {copiedId === project.shareId
                            ? <Check aria-hidden="true" className="size-4" />
                            : <Share2 aria-hidden="true" className="size-4" />}
                          <span role="status">{copiedId === project.shareId ? "Link copied" : "Copy review link"}</span>
                        </button>
                        <DeleteButton
                          onDelete={() => {
                            setActionError("");
                            void deleteProject(project.shareId).catch(error => setActionError(reviewErrorMessage(error)));
                          }}
                          confirmation="Delete this review and revoke its share link?"
                          label="Delete review"
                          className={`${cardAction} ${isDay ? "text-red-700" : "text-red-300"}`}
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                          Delete review
                        </DeleteButton>
                      </div>
                    </details>
                  </article>
                );
              })}

            </div>
          )}
        </div>
      </main>

      {/* Upgrade Modal for 1-Canvas Limit Enforcement */}
      {showUpgradeModal && (
        <StudioUpgradeModal
          theme={theme}
          onClose={() => setShowUpgradeModal(false)}
        />
      )}

      {/* Project Punchlist Drawer */}
      {selectedPunchlistProject && (
        <ProjectPunchlistDrawer
          project={projects.find(project => project.shareId === selectedPunchlistProject.shareId) ?? null}
          theme={theme}
          onClose={() => setSelectedPunchlistProject(null)}
        />
      )}

      {/* Firm Monogram Onboarding Modal */}
      {showOnboardingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-[#0a0a0c] border border-white/15 p-6 shadow-2xl text-white">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center mb-4">
              <TesseractMark size={22} className="text-white" />
            </div>
            <h3 className="font-serif text-lg font-medium mb-1">Name Your Studio</h3>
            <p className="text-xs text-zinc-400 mb-5 leading-relaxed">
              Your studio or agency name appears on client review links and sign-off seals.
            </p>
            <form onSubmit={handleOnboardingSubmit} className="space-y-4">
              <input
                type="text"
                autoFocus
                placeholder="e.g. Atelier Noir, Studio Form..."
                value={onboardingFirmInput}
                onChange={(e) => setOnboardingFirmInput(e.target.value)}
                className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-white text-black text-xs font-mono font-semibold rounded-xl hover:bg-zinc-200 transition-all cursor-pointer active:scale-[0.96]"
              >
                Save & Continue
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Native Interactive Dashboard Walkthrough Guide */}
      <DashboardTour />
    </div>
  );
}
