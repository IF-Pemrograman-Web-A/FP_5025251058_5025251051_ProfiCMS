
import { useEffect, useRef, useState } from "react";
import {
  deleteOfflineSnapshot,
  enqueueOfflineDraft,
  getOfflineSnapshot,
  listOfflineDrafts,
  removeOfflineDraft,
  saveOfflineSnapshot,
  syncOfflineDraftQueue,
} from "./offlineStore.js";

// Local development talks to the PHP dev server. Production uses the same-origin /backend path.
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "http://localhost:8000" : "/backend")).replace(/\/+$/, "");
const apiUrl = (path) => `${API_BASE_URL}/${String(path).replace(/^\/+/, "")}`;
const assetUrl = (path) => apiUrl(path);

const PROJECT_API = apiUrl("api/projects.php");
const PROFILE_API = apiUrl("api/profile.php");
const MEDIA_API = apiUrl("api/media.php");
const LOGIN_API = apiUrl("api/login.php");
const AUTH_API = apiUrl("api/auth.php");
const LOGOUT_API = apiUrl("api/logout.php");
const MESSAGES_API = apiUrl("api/messages.php");
const CSRF_API = apiUrl("api/csrf.php");
const OFFLINE_USER_KEY = "proficms:last-known-admin";
const OFFLINE_LOGOUT_KEY = "proficms:logout-pending";

// Every state-changing request first obtains a session-bound CSRF token.
const apiFetch = async (url, options = {}) => {
  const requestedMethod = String(options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  let requestUrl = url;
  let requestOptions = { ...options };

  // InfinityFree free hosting accepts GET and POST only. On production,
  // tunnel PUT/PATCH/DELETE through POST using a restricted _method query.
  // Local development keeps the original HTTP verbs for normal REST testing.
  if (!import.meta.env.DEV && ["PUT", "PATCH", "DELETE"].includes(requestedMethod)) {
    const separator = requestUrl.includes("?") ? "&" : "?";
    requestUrl = `${requestUrl}${separator}_method=${requestedMethod}`;
    requestOptions.method = "POST";
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(requestedMethod)) {
    const tokenResponse = await fetch(CSRF_API, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const tokenResult = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenResult.csrfToken) {
      throw new Error(tokenResult.message || "Unable to initialize the secure request. Please refresh and try again.");
    }
    headers.set("X-CSRF-Token", tokenResult.csrfToken);
  }

  return fetch(requestUrl, {
    ...requestOptions,
    headers,
    credentials: "include",
  });
};

const palette = {
  page: "bg-[#EFEFE1]",
  card: "bg-[#FCFCF7]",
  border: "border-[#DDE2DF]",
  text: "text-[#263A56]",
  muted: "text-[#596A7D]",
  primary: "bg-[#4688BD]",
  primaryHover: "hover:bg-[#304B8E]",
  cyan: "bg-[#83D7EA]",
};


// RICH CONTENT HELPERS
const SAFE_RICH_TAGS = new Set(["P", "DIV", "BR", "STRONG", "B", "EM", "I", "U", "UL", "OL", "LI", "H2", "H3", "BLOCKQUOTE", "A", "IMG"]);

function sanitizeRichHtml(html) {
  if (typeof window === "undefined" || !window.DOMParser) return String(html || "");
  const parsed = new window.DOMParser().parseFromString(`<div>${String(html || "")}</div>`, "text/html");
  const root = parsed.body.firstElementChild;
  if (!root) return "";

  const cleanNode = (parent) => {
    [...parent.children].forEach((node) => {
      if (!SAFE_RICH_TAGS.has(node.tagName)) {
        node.replaceWith(parsed.createTextNode(node.textContent || ""));
        return;
      }

      [...node.attributes].forEach((attribute) => {
        const allowed = node.tagName === "A"
          ? ["href", "title"]
          : node.tagName === "IMG"
            ? ["src", "alt", "title"]
            : [];
        if (!allowed.includes(attribute.name.toLowerCase())) node.removeAttribute(attribute.name);
      });

      if (node.tagName === "A") {
        const href = (node.getAttribute("href") || "").trim();
        if (href && !/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href)) node.removeAttribute("href");
        node.setAttribute("rel", "noopener noreferrer");
      }
      if (node.tagName === "IMG") {
        const src = (node.getAttribute("src") || "").trim();
        const uploadMatch = src.match(/(?:^|\/)uploads\/([a-zA-Z0-9._-]+)$/i);
        if (!uploadMatch) {
          node.remove();
          return;
        }
        // Store environment-neutral upload paths in HTML, then resolve to localhost or /backend.
        node.setAttribute("src", assetUrl(`uploads/${uploadMatch[1]}`));
        node.setAttribute("loading", "lazy");
      }
      cleanNode(node);
    });
  };

  cleanNode(root);
  return root.innerHTML;
}

function RichContent({ content, className = "" }) {
  const value = String(content || "");
  const isRich = /<(p|div|br|strong|b|em|i|u|ul|ol|li|h2|h3|blockquote|a|img)(\s|>|\/)/i.test(value);
  if (!isRich) return <p className={`whitespace-pre-line ${className}`}>{value}</p>;
  return <div className={`proficms-rich-content ${className}`} dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(value) }} />;
}

function RichTextEditor({ value, onChange, media = [] }) {
  const editorRef = useRef(null);
  const linkRangeRef = useRef(null);
  const [selectedMediaId, setSelectedMediaId] = useState("");
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");

  useEffect(() => {
    if (!editorRef.current) return;
    const safeValue = sanitizeRichHtml(value || "");
    if (editorRef.current.innerHTML !== safeValue) editorRef.current.innerHTML = safeValue;
  }, [value]);

  const runCommand = (command, argument = null) => {
    editorRef.current?.focus();
    document.execCommand(command, false, argument);
    if (editorRef.current) onChange(sanitizeRichHtml(editorRef.current.innerHTML));
  };

  const openLinkDialog = () => {
    const selection = window.getSelection();
    const hasSelection = selection && selection.rangeCount > 0
      && editorRef.current?.contains(selection.anchorNode);
    const range = hasSelection ? selection.getRangeAt(0).cloneRange() : null;
    linkRangeRef.current = range;
    setLinkText(range && !range.collapsed ? range.toString() : "");
    setLinkUrl("");
    setLinkError("");
    setLinkDialogOpen(true);
  };

  const closeLinkDialog = () => {
    setLinkDialogOpen(false);
    setLinkError("");
    linkRangeRef.current = null;
  };

  const insertLink = (event) => {
    event.preventDefault();
    const url = linkUrl.trim();
    const validProtocol = /^(https?:\/\/|mailto:|tel:)/i.test(url);
    let validUrl = false;
    try {
      if (/^https?:\/\//i.test(url)) {
        const parsed = new URL(url);
        validUrl = Boolean(parsed.hostname);
      } else if (/^mailto:/i.test(url)) {
        validUrl = /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(url);
      } else if (/^tel:/i.test(url)) {
        validUrl = /^tel:\+?[0-9(). -]{5,}$/i.test(url);
      }
    } catch {
      validUrl = false;
    }

    if (!validProtocol || !validUrl) {
      setLinkError("Masukkan alamat website, email, atau nomor telepon yang valid.");
      return;
    }

    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const selection = window.getSelection();
    const savedRange = linkRangeRef.current;
    if (selection && savedRange && editor.contains(savedRange.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }

    const activeRange = selection && selection.rangeCount > 0
      && editor.contains(selection.anchorNode)
      ? selection.getRangeAt(0)
      : null;
    const anchor = document.createElement("a");
    anchor.setAttribute("href", url);
    anchor.setAttribute("rel", "noopener noreferrer");

    if (activeRange && !activeRange.collapsed) {
      anchor.appendChild(activeRange.extractContents());
      activeRange.insertNode(anchor);
    } else {
      anchor.textContent = linkText.trim() || url;
      if (activeRange) {
        activeRange.insertNode(anchor);
      } else {
        editor.appendChild(anchor);
      }
    }

    if (selection) selection.removeAllRanges();
    onChange(sanitizeRichHtml(editor.innerHTML));
    closeLinkDialog();
  };

  const insertSelectedImage = () => {
    const item = media.find((entry) => String(entry.id) === String(selectedMediaId));
    if (!item) return;
    const source = assetUrl(item.file_path);
    const alt = String(item.file_name || "Portfolio image").replace(/[&<>\"]/g, "");
    editorRef.current?.focus();
    document.execCommand("insertHTML", false, `<img src="${source}" alt="${alt}" />`);
    if (editorRef.current) onChange(sanitizeRichHtml(editorRef.current.innerHTML));
  };

  const tools = [
    ["Bold", "bold"], ["Italic", "italic"], ["Underline", "underline"],
    ["H2", "formatBlock", "<h2>"], ["• List", "insertUnorderedList"], ["1. List", "insertOrderedList"],
    ["Quote", "formatBlock", "<blockquote>"]
  ];

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-[#DDE2DF] bg-white">
        <div className="flex flex-wrap items-center gap-1 border-b border-[#DDE2DF] bg-[#F4F6F2] p-2">
          {tools.map(([label, command, argument]) => (
            <button key={label} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runCommand(command, argument)} className="rounded-md border border-transparent px-2.5 py-2 text-[11px] font-medium text-[#304B8E] hover:border-[#C8DCE6] hover:bg-white" aria-label={label}>{label}</button>
          ))}
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={openLinkDialog} className="rounded-md border border-transparent px-2.5 py-2 text-[11px] font-medium text-[#304B8E] hover:border-[#C8DCE6] hover:bg-white">Link</button>
          <div className="ml-auto flex min-w-0 items-center gap-1">
            <select aria-label="Choose image from media library" value={selectedMediaId} onChange={(event) => setSelectedMediaId(event.target.value)} className="min-w-0 max-w-[150px] rounded-md border border-[#DDE2DF] bg-white px-2 py-2 text-[10px] text-[#586B7E]">
              <option value="">Image from library</option>
              {media.map((item) => <option key={item.id} value={item.id}>{item.file_name}</option>)}
            </select>
            <button type="button" disabled={!selectedMediaId} onMouseDown={(event) => event.preventDefault()} onClick={insertSelectedImage} className="rounded-md bg-[#4688BD] px-2.5 py-2 text-[10px] font-medium text-white hover:bg-[#304B8E] disabled:opacity-40">Insert</button>
          </div>
        </div>
        <div ref={editorRef} contentEditable suppressContentEditableWarning role="textbox" aria-label="Rich text content editor" aria-multiline="true" onInput={(event) => onChange(sanitizeRichHtml(event.currentTarget.innerHTML))} className="proficms-rich-content min-h-[170px] px-4 py-4 text-[13px] leading-7 text-[#263A56] outline-none focus:bg-[#FCFCF7]" />
        <div className="border-t border-[#DDE2DF] px-4 py-2 text-[10px] text-[#596A7D]">Format text, add lists and links, or insert an image from Media Manager.</div>
      </div>

      {linkDialogOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#172D50]/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeLinkDialog(); }}>
          <form role="dialog" aria-modal="true" aria-labelledby="link-dialog-title" onSubmit={insertLink} className="my-auto w-full max-w-md rounded-2xl border border-[#DDE2DF] bg-[#FCFCF7] p-5 shadow-[0_24px_80px_rgba(23,45,80,.24)] sm:p-7">
            <div className="flex items-start justify-between gap-4 border-b border-[#DDE2DF] pb-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#596A7D]">Content editor / Insert link</p>
                <h3 id="link-dialog-title" className="mt-2 text-xl font-semibold tracking-[-0.03em] text-[#263A56]">Add a link</h3>
                <p className="mt-1 text-[12px] leading-5 text-[#596A7D]">Tambahkan tautan ke teks yang dipilih atau buat teks tautan baru.</p>
              </div>
              <button type="button" onClick={closeLinkDialog} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DDE2DF] text-lg text-[#586B7E] transition hover:bg-[#EAF5F7]" aria-label="Close dialog">×</button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="proficms-link-text" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.15em] text-[#586B7E]">Text to display</label>
                <input id="proficms-link-text" value={linkText} onChange={(event) => setLinkText(event.target.value)} placeholder="Contoh: Visit my website" className="w-full rounded-lg border border-[#D5E0E5] bg-white px-3.5 py-3 text-[13px] text-[#263A56] outline-none transition placeholder:text-[#A0AAB2] focus:border-[#4688BD] focus:ring-2 focus:ring-[#83D7EA]/35" />
              </div>
              <div>
                <label htmlFor="proficms-link-url" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.15em] text-[#586B7E]">Website / email / phone address</label>
                <input id="proficms-link-url" value={linkUrl} onChange={(event) => { setLinkUrl(event.target.value); setLinkError(""); }} placeholder="https://example.com" autoFocus inputMode="url" className="w-full rounded-lg border border-[#D5E0E5] bg-white px-3.5 py-3 text-[13px] text-[#263A56] outline-none transition placeholder:text-[#A0AAB2] focus:border-[#4688BD] focus:ring-2 focus:ring-[#83D7EA]/35" />
                <p className="mt-1.5 text-[10px] text-[#596A7D]">Mendukung https://, http://, mailto:, dan tel:.</p>
                {linkError && <p role="alert" className="mt-2 rounded-lg border border-[#E8C9C3] bg-[#FBF0ED] px-3 py-2 text-[11px] text-[#9B5147]">{linkError}</p>}
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 border-t border-[#DDE2DF] pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeLinkDialog} className="rounded-lg border border-[#D5E0E5] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#586B7E] transition hover:bg-[#F2F5F3]">Cancel</button>
              <button type="submit" disabled={!linkUrl.trim()} className="rounded-lg bg-[#4688BD] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-[#304B8E] disabled:cursor-not-allowed disabled:opacity-45">Insert link</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

// PUBLIC PORTFOLIO
export function PublicProfile() {
  const [sections, setSections] = useState([]);
  const [projects, setProjects] = useState([]);
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [contactForm, setContactForm] = useState({ name: "", email: "", subject: "", message: "", website: "" });
  const [contactSending, setContactSending] = useState(false);
  const [contactFeedback, setContactFeedback] = useState(null);
  const [offlineProfile, setOfflineProfile] = useState(false);

  useEffect(() => {
    const loadPublicProfile = async () => {
      try {
        const [profileResponse, projectResponse, mediaResponse] = await Promise.all([
          apiFetch(PROFILE_API),
          apiFetch(PROJECT_API),
          apiFetch(MEDIA_API),
        ]);

        const [profileResult, projectResult, mediaResult] = await Promise.all([
          profileResponse.json(),
          projectResponse.json(),
          mediaResponse.json(),
        ]);

        if (!profileResponse.ok || profileResult.success === false) {
          throw new Error(profileResult.message || "Unable to load profile.");
        }
        if (!projectResponse.ok || projectResult.success === false) {
          throw new Error(projectResult.message || "Unable to load projects.");
        }

        const nextSections = profileResult.data || [];
        const nextProjects = projectResult.data || [];
        const nextMedia = mediaResponse.ok && mediaResult.success !== false ? (mediaResult.data || []) : [];

        setSections(nextSections);
        setProjects(nextProjects);
        setMedia(nextMedia);
        setOfflineProfile(false);
        await Promise.all([
          saveOfflineSnapshot("public-profile-sections", nextSections),
          saveOfflineSnapshot("public-projects", nextProjects),
          saveOfflineSnapshot("public-media", nextMedia),
        ]);
      } catch (err) {
        console.warn("Public profile network request failed; trying the saved offline copy.", err);
        try {
          const [cachedSections, cachedProjects, cachedMedia] = await Promise.all([
            getOfflineSnapshot("public-profile-sections"),
            getOfflineSnapshot("public-projects"),
            getOfflineSnapshot("public-media"),
          ]);

          if (Array.isArray(cachedSections) && Array.isArray(cachedProjects)) {
            setSections(cachedSections);
            setProjects(cachedProjects);
            setMedia(Array.isArray(cachedMedia) ? cachedMedia : []);
            setOfflineProfile(true);
            setError("");
          } else {
            throw err;
          }
        } catch (cacheError) {
          console.error(cacheError);
          setError(err.message || "This portfolio has not been saved for offline viewing yet.");
        }
      } finally {
        setLoading(false);
      }
    };

    loadPublicProfile();
  }, []);

  const getSection = (name) =>
    sections.find((section) =>
      String(section.section_name || "").toLowerCase() === name.toLowerCase()
    );

  const about = getSection("about");
  const education = getSection("education");
  const skills = getSection("skills");
  const experience = getSection("experience");
  const heroImage = media.find((item) => Number(item.is_profile_photo) === 1) || media[0];

  const handleContactSubmit = async (event) => {
    event.preventDefault();
    setContactSending(true);
    setContactFeedback(null);
    try {
      const response = await apiFetch(MESSAGES_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contactForm),
      });
      const result = await response.json();
      if (!response.ok || result.success === false) throw new Error(result.message || "Unable to send your message.");
      setContactForm({ name: "", email: "", subject: "", message: "", website: "" });
      setContactFeedback({ type: "success", text: "Thank you. Your message has been sent." });
    } catch (submitError) {
      setContactFeedback({ type: "error", text: submitError.message || "Unable to send your message." });
    } finally {
      setContactSending(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F8F8F1] px-6 py-20 text-[#263A56]">
        <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">ProfiCMS™ / Portfolio</p>
        <p className="mt-8 font-serif text-2xl italic">Loading portfolio...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-[#F8F8F1] px-6 py-20 text-[#263A56]">
        <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">ProfiCMS™ / Portfolio</p>
        <h1 className="mt-8 font-serif text-3xl">Portfolio unavailable.</h1>
        <p className="mt-3 max-w-xl text-sm text-[#596A7D]">{error}</p>
        <p className="mt-6 text-xs text-[#596A7D]">Please check the connection and try again.</p>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#EFEFE1] text-[#263A56]">
      <main className="mx-auto min-h-screen max-w-[1440px] bg-[#F8F8F1]">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DDE2DF] px-6 py-5 sm:px-10 lg:px-16">
          <a href="/portfolio" className="font-sans text-xl font-black tracking-[-0.08em]">
            PROFI<span className="font-serif font-normal italic text-[#304B8E]">CMS</span>
          </a>
          <nav className="flex items-center gap-5 text-[11px] uppercase tracking-[0.16em] text-[#586B7E] sm:gap-8">
            <a href="#about" className="hover:text-[#4688BD]">About</a>
            <a href="#work" className="hover:text-[#4688BD]">Work</a>
            <a href="#contact" className="hover:text-[#4688BD]">Contact</a>
          </nav>
        </header>

        {offlineProfile && (
          <div className="border-b border-[#DDE2DF] bg-[#F4EBDD] px-6 py-3 text-[11px] uppercase tracking-[0.12em] text-[#6F5435] sm:px-10 lg:px-16" role="status">
            Offline viewing / Showing the most recently saved public profile.
          </div>
        )}

        <section className="grid gap-8 border-b-2 border-[#263A56] px-6 py-14 sm:px-10 sm:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:px-16">
          <div>
            <p className="mb-6 text-[11px] uppercase tracking-[0.24em] text-[#596A7D]">Personal portfolio / Selected work</p>
            <h1 className="max-w-[950px] font-sans text-[clamp(38px,6vw,72px)] font-semibold uppercase leading-[0.9] tracking-[-0.075em]">
              {about?.title || "Personal"}<br />
              <span className="font-serif font-normal italic tracking-[-0.075em] text-[#4688BD]">portfolio.</span>
            </h1>
          </div>
          <div className="lg:pb-2">
            {about?.content ? (
              <RichContent content={about.content} className="max-w-[440px] font-serif text-xl leading-[1.35] text-[#44566D]" />
            ) : (
              <p className="max-w-[360px] font-serif text-xl italic leading-[1.35] text-[#596A7D]">
                Profile information will appear here when it has been added in the editor.
              </p>
            )}
            <p className="mt-7 border-t border-[#DDE2DF] pt-3 text-[12px] uppercase tracking-[0.18em] text-[#596A7D]">
              Profile / Projects / Background
            </p>
          </div>
        </section>

        {heroImage && (
          <section className="grid gap-0 border-b border-[#DDE2DF] lg:grid-cols-[1.35fr_0.65fr]">
            <div className="max-h-[620px] overflow-hidden bg-[#E6F3F6]">
              <img
                src={assetUrl(heroImage.file_path)}
                alt={heroImage.file_name}
                className="h-full max-h-[620px] w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-between border-t border-[#DDE2DF] p-6 sm:p-10 lg:border-l lg:border-t-0 lg:p-12">
              <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">Image archive / 01</p>
              <div>
                <p className="font-serif text-2xl italic">Visual notes.</p>
                <p className="mt-3 break-words text-[12px] leading-5 text-[#596A7D]">{heroImage.file_name}</p>
              </div>
            </div>
          </section>
        )}

        <section id="work" className="border-b-2 border-[#263A56] px-6 py-14 sm:px-10 lg:px-16 lg:py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#DDE2DF] pb-4">
            <div>
              <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">01 / Selected work</p>
              <h2 className="mt-2 font-serif text-3xl tracking-[-0.05em] sm:text-4xl">Projects & experiments</h2>
            </div>
            <p className="text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">{projects.length} entries</p>
          </div>

          {projects.length === 0 ? (
            <p className="py-10 font-serif text-2xl italic text-[#596A7D]">No projects have been published yet.</p>
          ) : (
            <div className="grid gap-px bg-[#DDE2DF] md:grid-cols-2">
              {projects.map((project, index) => (
                <article key={project.id} className={`flex min-h-[230px] flex-col justify-between p-6 sm:p-8 ${index % 2 === 0 ? "bg-[#E6F3F6]" : "bg-[#F4F5ED]"}`}>
                  <div className="flex items-center justify-between">
                    <p className="text-[12px] uppercase tracking-[0.18em] text-[#596A7D]">Work / {String(index + 1).padStart(2, "0")}</p>
                    <span className="font-serif text-xl italic text-[#4688BD]">↗</span>
                  </div>
                  <div className="mt-12">
                    {project.image_path && <img src={assetUrl(project.image_path)} alt={`${project.title} preview`} loading="lazy" className="mb-5 aspect-[16/9] w-full max-w-[520px] rounded-lg object-cover" />}
                    <h3 className="max-w-[560px] font-sans text-2xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-3xl">{project.title}</h3>
                    {project.description && <RichContent content={project.description} className="mt-4 max-w-[520px] text-[11px] leading-[1.7] text-[#586B7E]" />}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section id="about" className="grid gap-10 border-b border-[#DDE2DF] px-6 py-14 sm:px-10 lg:grid-cols-[0.7fr_1.3fr] lg:px-16 lg:py-20">
          <div>
            <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">02 / About</p>
            <h2 className="mt-2 font-serif text-3xl tracking-[-0.05em]">Background</h2>
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
            {[education, skills, experience].filter(Boolean).map((section, index) => (
              <article key={section.id} className="border-t border-[#DDE2DF] pt-4">
                <p className="text-[12px] uppercase tracking-[0.18em] text-[#596A7D]">
                  0{index + 1} / {section.section_name}
                </p>
                <h3 className="mt-3 font-serif text-2xl">{section.title || section.section_name}</h3>
                <RichContent content={section.content || "No details added yet."} className="mt-3 text-[11px] leading-[1.8] text-[#586B7E]" />
              </article>
            ))}
            {!education && !skills && !experience && (
              <p className="text-sm text-[#596A7D]">Education, skills, and experience details have not been added yet.</p>
            )}
          </div>
        </section>

        {media.length > 1 && (
          <section className="border-b border-[#DDE2DF] px-6 py-14 sm:px-10 lg:px-16">
            <div className="mb-7">
              <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">03 / Visual archive</p>
              <h2 className="mt-2 font-serif text-3xl">Images & references</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {media.map((item, index) => (
                <figure key={item.id} className="min-w-0">
                  <div className="aspect-[4/5] overflow-hidden bg-[#E6F3F6]">
                    <img src={assetUrl(item.file_path)} alt={item.file_name} className="h-full w-full object-cover" loading="lazy" />
                  </div>
                  <figcaption className="mt-2 truncate text-[11px] text-[#586B7E]">{item.file_name}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        <section id="contact" className="grid gap-8 border-b border-[#DDE2DF] px-6 py-14 sm:px-10 lg:grid-cols-[0.7fr_1.3fr] lg:px-16 lg:py-20">
          <div>
            <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">04 / Contact</p>
            <h2 className="mt-2 font-serif text-3xl tracking-[-0.05em]">Start a conversation.</h2>
            <p className="mt-3 max-w-xs text-[12px] leading-6 text-[#596A7D]">Send a note using the form. Messages go directly to the portfolio owner's inbox.</p>
          </div>
          <form onSubmit={handleContactSubmit} className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="contact-name" className="mb-1.5 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Name</label><input id="contact-name" required maxLength={100} value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} className="min-h-11 w-full rounded-lg border border-[#DDE2DF] bg-white px-3 py-2 text-sm outline-none focus:border-[#4688BD]" /></div>
            <div><label htmlFor="contact-email" className="mb-1.5 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Email</label><input id="contact-email" type="email" required maxLength={150} value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} className="min-h-11 w-full rounded-lg border border-[#DDE2DF] bg-white px-3 py-2 text-sm outline-none focus:border-[#4688BD]" /></div>
            <div className="sm:col-span-2"><label htmlFor="contact-subject" className="mb-1.5 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Subject</label><input id="contact-subject" required maxLength={180} value={contactForm.subject} onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })} className="min-h-11 w-full rounded-lg border border-[#DDE2DF] bg-white px-3 py-2 text-sm outline-none focus:border-[#4688BD]" /></div>
            <div className="sm:col-span-2"><label htmlFor="contact-message" className="mb-1.5 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Message</label><textarea id="contact-message" required minLength={10} maxLength={5000} rows={5} value={contactForm.message} onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })} className="w-full rounded-lg border border-[#DDE2DF] bg-white px-3 py-3 text-sm leading-6 outline-none focus:border-[#4688BD]" /></div>
            <input type="text" name="website" value={contactForm.website} onChange={(e) => setContactForm({ ...contactForm, website: e.target.value })} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[10000px] h-px w-px opacity-0" />
            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
              <p role="status" aria-live="polite" className={`text-[12px] ${contactFeedback?.type === "error" ? "text-[#A54F45]" : "text-[#2F6F68]"}`}>{contactFeedback?.text || "Your details are only used to respond to this message."}</p>
              <button type="submit" disabled={contactSending} className="min-h-11 rounded-lg bg-[#304B8E] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-[#263A56] disabled:opacity-50">{contactSending ? "Sending…" : "Send message ↗"}</button>
            </div>
          </form>
        </section>

        <footer id="details" className="flex flex-wrap items-end justify-between gap-6 px-6 py-10 sm:px-10 lg:px-16">
          <div>
            <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">End of index</p>
            <p className="mt-3 font-serif text-2xl italic">Thank you for looking.</p>
          </div>
          <p className="text-[12px] uppercase tracking-[0.17em] text-[#596A7D]">ProfiCMS™ / Personal portfolio</p>
        </footer>
      </main>
    </div>
  );
}


function AdminDashboard({ user, onLogout }) {
  const [activePage, setActivePage] = useState("overview");

  const [projects, setProjects] = useState([]);
  const [sections, setSections] = useState([]);
  const [media, setMedia] = useState([]);
  const [loadingMedia, setLoadingMedia] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [mediaDeleteTarget, setMediaDeleteTarget] = useState(null);
  const [deletingMedia, setDeletingMedia] = useState(false);

  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [projectStatus, setProjectStatus] = useState("draft");
  const [projectImagePath, setProjectImagePath] = useState("");
  const [newSectionName, setNewSectionName] = useState("");
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [previewTarget, setPreviewTarget] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [confirmAction, setConfirmAction] = useState(null);

  const [savingId, setSavingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState(null);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [pendingOfflineDrafts, setPendingOfflineDrafts] = useState([]);
  const [offlineDraftKind, setOfflineDraftKind] = useState("project");
  const [offlineSectionName, setOfflineSectionName] = useState("");
  const [offlineDraftTitle, setOfflineDraftTitle] = useState("");
  const [offlineDraftContent, setOfflineDraftContent] = useState("");
  const [offlineProjectDescription, setOfflineProjectDescription] = useState("");
  const [syncingOfflineDrafts, setSyncingOfflineDrafts] = useState(false);
  const syncLockRef = useRef(false);

  // NOTIFICATION SYSTEM
  const showToast = (type, message) => {
    setToast({
      id: Date.now(),
      type,
      message,
    });
  };

  const refreshOfflineDrafts = async () => {
    try {
      setPendingOfflineDrafts(await listOfflineDrafts());
    } catch (error) {
      console.error("Unable to read offline drafts:", error);
      showToast("error", "Offline storage is unavailable in this browser.");
    }
  };

  const syncPendingOfflineDrafts = async ({ silent = false } = {}) => {
    if (!navigator.onLine || syncLockRef.current) return;

    syncLockRef.current = true;
    setSyncingOfflineDrafts(true);
    try {
      const result = await syncOfflineDraftQueue(async (draft) => {
        const endpoint = draft.kind === "section" ? PROFILE_API : PROJECT_API;
        const response = await apiFetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft.payload),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok || body.success === false) {
          throw new Error(`${response.status}: ${body.message || "Unable to synchronize this draft."}`);
        }
        return body;
      });

      setPendingOfflineDrafts(result.remaining);
      if (result.synced > 0) {
        await Promise.all([fetchProjects(), fetchProfile()]);
        if (!silent) showToast("success", `${result.synced} offline draft(s) synchronized successfully.`);
      }
      if (result.errors.length > 0 && !silent) {
        showToast("warning", result.errors[0].message.includes("401")
          ? "Your admin session has expired. Sign in again to synchronize the remaining drafts."
          : `Some drafts remain on this device: ${result.errors[0].message}`);
      }
    } catch (error) {
      console.error("Offline synchronization failed:", error);
      if (!silent) showToast("error", error.message || "Unable to synchronize offline drafts.");
    } finally {
      syncLockRef.current = false;
      setSyncingOfflineDrafts(false);
      await refreshOfflineDrafts();
    }
  };

  const handleSaveOfflineDraft = async (event) => {
    event.preventDefault();
    const cleanTitle = offlineDraftTitle.trim();

    if (!cleanTitle) {
      showToast("warning", "Please enter a title for your offline draft.");
      return;
    }

    try {
      let payload;
      if (offlineDraftKind === "section") {
        const cleanName = offlineSectionName.trim();
        if (!cleanName) {
          showToast("warning", "Section name is required.");
          return;
        }
        payload = {
          section_name: cleanName,
          title: cleanTitle,
          content: offlineDraftContent,
          status: "draft",
        };
      } else {
        payload = {
          title: cleanTitle,
          description: offlineProjectDescription.trim(),
          status: "draft",
          image_path: null,
        };
      }

      await enqueueOfflineDraft(offlineDraftKind, payload);
      await refreshOfflineDrafts();
      setOfflineSectionName("");
      setOfflineDraftTitle("");
      setOfflineDraftContent("");
      setOfflineProjectDescription("");
      showToast("success", "Draft saved on this device in IndexedDB. It will sync when you are online.");
    } catch (error) {
      console.error("Unable to save offline draft:", error);
      showToast("error", error.message || "Unable to save the offline draft.");
    }
  };

  const handleRemoveOfflineDraft = async (localId) => {
    await removeOfflineDraft(localId);
    await refreshOfflineDrafts();
    showToast("success", "Offline draft removed from this device.");
  };

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => {
      setToast(null);
    }, 3500);

    return () => clearTimeout(timer);
  }, [toast]);

  // GET PROJECTS — keep an admin-only IndexedDB snapshot for offline workspace use.
  const fetchProjects = async () => {
    try {
      const response = await apiFetch(`${PROJECT_API}?scope=admin`);
      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load projects.");
      }

      const rows = result.data || [];
      setProjects(rows);
      await saveOfflineSnapshot("admin-projects", rows);
    } catch (error) {
      console.error(error);
      if (!navigator.onLine) {
        const cached = await getOfflineSnapshot("admin-projects");
        if (Array.isArray(cached)) {
          setProjects(cached);
        } else {
          setProjects([]);
        }
      } else {
        showToast("error", error.message || "Unable to load projects.");
      }
    } finally {
      setLoadingProjects(false);
    }
  };

  // GET PROFILE — keep an admin-only IndexedDB snapshot for offline workspace use.
  const fetchProfile = async () => {
    try {
      const response = await apiFetch(`${PROFILE_API}?scope=admin`);
      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load profile.");
      }

      const rows = result.data || [];
      setSections(rows);
      await saveOfflineSnapshot("admin-sections", rows);
    } catch (error) {
      console.error(error);
      if (!navigator.onLine) {
        const cached = await getOfflineSnapshot("admin-sections");
        if (Array.isArray(cached)) {
          setSections(cached);
        } else {
          setSections([]);
        }
      } else {
        showToast("error", error.message || "Unable to load profile.");
      }
    } finally {
      setLoadingProfile(false);
    }
  };

  // GET MEDIA — image metadata is cached; image files are cached by the service worker as they load.
  const fetchMedia = async () => {
    try {
      const response = await apiFetch(MEDIA_API);
      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load media.");
      }

      const rows = result.data || [];
      setMedia(rows);
      await saveOfflineSnapshot("media-list", rows);
    } catch (error) {
      console.error(error);
      if (!navigator.onLine) {
        const cached = await getOfflineSnapshot("media-list");
        setMedia(Array.isArray(cached) ? cached : []);
      } else {
        showToast("error", error.message || "Unable to load media.");
      }
    } finally {
      setLoadingMedia(false);
    }
  };

  // UPLOAD MEDIA
  const handleUploadMedia = async (e) => {
    e.preventDefault();

    if (!selectedFile) {
      showToast("warning", "Please select an image first.");
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

    if (!allowedTypes.includes(selectedFile.type)) {
      showToast("warning", "Please choose a JPG, PNG, WEBP, or GIF image.");
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      showToast("warning", "The maximum image size is 5 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);

    setUploading(true);

    try {
      const response = await apiFetch(MEDIA_API, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Upload failed.");
      }

      setSelectedFile(null);
      e.target.reset();

      await fetchMedia();
      showToast("success", "Image uploaded successfully.");
    } catch (error) {
      console.error(error);
      showToast("error", error.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  // DELETE MEDIA
  const confirmDeleteMedia = async () => {
    if (!mediaDeleteTarget || deletingMedia) return;

    setDeletingMedia(true);

    try {
      const response = await apiFetch(
        `${MEDIA_API}?id=${encodeURIComponent(mediaDeleteTarget.id)}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to delete media.");
      }

      setMediaDeleteTarget(null);
      await fetchMedia();
      showToast("success", "Image deleted successfully.");
    } catch (error) {
      console.error(error);
      setMediaDeleteTarget(null);
      showToast("error", error.message || "Unable to delete media.");
    } finally {
      setDeletingMedia(false);
    }
  };

  const fetchMessages = async () => {
    try {
      const response = await apiFetch(MESSAGES_API);
      const result = await response.json();
      if (!response.ok || result.success === false) throw new Error(result.message || "Unable to load inbox.");
      setMessages(result.data || []);
    } catch (error) {
      console.error(error);
      if (navigator.onLine) showToast("error", error.message || "Unable to load inbox.");
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleMarkMessageRead = async (messageId) => {
    try {
      const response = await apiFetch(`${MESSAGES_API}?id=${encodeURIComponent(messageId)}`, { method: "PATCH" });
      const result = await response.json();
      if (!response.ok || result.success === false) throw new Error(result.message || "Unable to update message.");
      setMessages((current) => current.map((item) => String(item.id) === String(messageId) ? { ...item, is_read: 1 } : item));
      showToast("success", "Message marked as read.");
    } catch (error) {
      showToast("error", error.message || "Unable to update message.");
    }
  };

  const deleteMessage = async (messageId) => {
    try {
      const response = await apiFetch(`${MESSAGES_API}?id=${encodeURIComponent(messageId)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || result.success === false) throw new Error(result.message || "Unable to delete message.");
      setMessages((current) => current.filter((item) => String(item.id) !== String(messageId)));
      showToast("success", "Message deleted.");
    } catch (error) {
      showToast("error", error.message || "Unable to delete message.");
    }
  };

  const handleDeleteMessage = (messageId) => {
    setConfirmAction({
      eyebrow: "Inbox / Message removal",
      title: "Delete this message?",
      description: "Pesan ini akan dihapus permanen dari inbox dan tidak dapat dipulihkan.",
      confirmLabel: "Delete message",
      onConfirm: () => deleteMessage(messageId),
    });
  };

  const handleSetProfilePhoto = async (mediaId) => {
    try {
      const response = await apiFetch(MEDIA_API, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: mediaId }),
      });
      const result = await response.json();
      if (!response.ok || result.success === false) throw new Error(result.message || "Unable to set profile photo.");
      await fetchMedia();
      showToast("success", "Profile photo updated.");
    } catch (error) {
      showToast("error", error.message || "Unable to set profile photo.");
    }
  };

  useEffect(() => {
    fetchProjects();
    fetchProfile();
    fetchMedia();
    fetchMessages();
    refreshOfflineDrafts();

    const handleOffline = () => setIsOnline(false);
    const handleOnline = async () => {
      setIsOnline(true);
      await syncPendingOfflineDrafts({ silent: true });
      await Promise.all([fetchProjects(), fetchProfile(), fetchMedia(), fetchMessages()]);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  // CREATE / UPDATE PROJECT
  const handleProjectSubmit = async (e) => {
    e.preventDefault();

    const isEditing = editingId !== null;

    try {
      const response = await apiFetch(PROJECT_API, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(isEditing ? { id: editingId } : {}),
          title: title.trim(),
          description: description.trim(),
          status: projectStatus,
          image_path: projectImagePath || null,
        }),
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to save project.");
      }

      setTitle("");
      setDescription("");
      setEditingId(null);
      setProjectStatus("draft");
      setProjectImagePath("");

      await fetchProjects();

      showToast(
        "success",
        isEditing
          ? "Project updated successfully."
          : "Project created successfully."
      );
    } catch (error) {
      console.error(error);
      showToast("error", error.message || "Unable to save project.");
    }
  };

  // EDIT PROJECT
  const handleEditProject = (project) => {
    setEditingId(project.id);
    setTitle(project.title);
    setDescription(project.description || "");
    setProjectStatus(project.status || "published");
    setProjectImagePath(project.image_path || "");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // OPEN DELETE MODAL
  const handleDeleteProject = (project) => {
    setDeleteTarget(project);
  };

  // CONFIRM DELETE
  const confirmDeleteProject = async () => {
    if (!deleteTarget || deleting) return;

    setDeleting(true);

    try {
      const response = await apiFetch(
        `${PROJECT_API}?id=${deleteTarget.id}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to delete project.");
      }

      setDeleteTarget(null);

      await fetchProjects();

      showToast("success", "Project deleted successfully.");
    } catch (error) {
      console.error(error);
      setDeleteTarget(null);

      showToast("error", error.message || "Unable to delete project.");
    } finally {
      setDeleting(false);
    }
  };

  // CANCEL PROJECT EDIT
  const handleCancelEdit = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setProjectStatus("draft");
    setProjectImagePath("");
  };

  // CHANGE PROFILE
  const handleProfileChange = (id, field, value) => {
    setSections((previous) =>
      previous.map((section) =>
        String(section.id) === String(id)
          ? { ...section, [field]: value }
          : section
      )
    );
  };

  // SAVE PROFILE
  const handleSaveProfile = async (section) => {
    setSavingId(section.id);

    try {
      const response = await apiFetch(PROFILE_API, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: section.id,
          title: section.title,
          content: section.content,
          status: section.status || "draft",
        }),
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to save profile.");
      }

      await fetchProfile();

      showToast("success", "Profile changes saved successfully.");
    } catch (error) {
      console.error(error);
      showToast("error", error.message || "Unable to save profile.");
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateSection = async (event) => {
    event.preventDefault();
    if (!newSectionName.trim()) return;
    try {
      const response = await apiFetch(PROFILE_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section_name: newSectionName.trim(), title: newSectionTitle.trim(), content: "", status: "draft" }),
      });
      const result = await response.json();
      if (!response.ok || result.success === false) throw new Error(result.message || "Unable to create section.");
      setNewSectionName("");
      setNewSectionTitle("");
      await fetchProfile();
      showToast("success", "Section created as draft.");
    } catch (error) {
      showToast("error", error.message || "Unable to create section.");
    }
  };

  const deleteSection = async (section) => {
    try {
      const response = await apiFetch(`${PROFILE_API}?id=${encodeURIComponent(section.id)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || result.success === false) throw new Error(result.message || "Unable to delete section.");
      await fetchProfile();
      showToast("success", "Section deleted.");
    } catch (error) {
      showToast("error", error.message || "Unable to delete section.");
    }
  };

  const handleDeleteSection = (section) => {
    setConfirmAction({
      eyebrow: "Profile editor / Section removal",
      title: `Delete “${section.section_name}”?`,
      description: "Section beserta kontennya akan dihapus permanen dari profil.",
      confirmLabel: "Delete section",
      onConfirm: () => deleteSection(section),
    });
  };

  // NAVIGATION
  const menuItems = [
    { id: "overview", label: "Overview", icon: "◫" },
    { id: "profile", label: "Profile Editor", icon: "◎" },
    { id: "projects", label: "Projects", icon: "▧" },
    { id: "media", label: "Media Manager", icon: "▤" },
    { id: "inbox", label: "Message Inbox", icon: "✉" },
    { id: "offline", label: "Offline Drafts", icon: "↻" },
  ];

  const pageTitle = {
    overview: "Workspace overview",
    profile: "Profile details",
    projects: "Selected work",
    media: "Image library",
    inbox: "Visitor messages",
    offline: "Drafts saved on this device",
  };

  return (
    <div className="proficms-admin relative isolate min-h-screen overflow-x-hidden bg-[#EFEFE1] text-[#263A56] selection:bg-[#83D7EA]/40 selection:text-[#263A56]">
      <style>{`
        .proficms-admin::before,.proficms-login::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 10% 12%,rgba(131,215,234,.25),transparent 31%),radial-gradient(ellipse at 90% 86%,rgba(70,136,189,.12),transparent 29%),linear-gradient(135deg,#EFEFE1 0%,#F7F8F2 100%)}
        .proficms-admin .soft-panel{background:rgba(252,252,247,.9);border:1px solid #DDE2DF;border-radius:14px;box-shadow:0 8px 26px rgba(48,75,142,.055)}
        .proficms-rich-content p{margin:.45rem 0}.proficms-rich-content h2{font-size:1.25rem;font-weight:600;line-height:1.3;margin:.8rem 0}.proficms-rich-content h3{font-size:1.1rem;font-weight:600;line-height:1.35;margin:.7rem 0}.proficms-rich-content ul{list-style:disc;padding-left:1.4rem;margin:.6rem 0}.proficms-rich-content ol{list-style:decimal;padding-left:1.4rem;margin:.6rem 0}.proficms-rich-content blockquote{border-left:3px solid #83D7EA;padding-left:1rem;color:#586B7E;margin:.8rem 0}.proficms-rich-content a{color:#4688BD;text-decoration:underline;text-underline-offset:3px}.proficms-rich-content img{display:block;max-width:100%;height:auto;border-radius:10px;margin:.8rem 0}
        .proficms-login-intro{background-image:linear-gradient(140deg,#E4F3F6 0%,#EAF5F7 65%,#F4F5ED 100%)}
        .proficms-login-intro::before{content:"";position:absolute;width:270px;height:270px;right:-142px;top:-112px;border-radius:50%;background:radial-gradient(circle,rgba(131,215,234,.34),rgba(131,215,234,0) 70%);pointer-events:none}
        .proficms-login-intro::after{content:"";position:absolute;width:160px;height:160px;right:34px;bottom:42px;border:1px solid rgba(70,136,189,.16);border-radius:50%;pointer-events:none}
        .proficms-login-intro>*{position:relative;z-index:1}
        .proficms-admin button,.proficms-login button,.proficms-login a{ -webkit-tap-highlight-color:transparent }
        .proficms-admin button:focus-visible,.proficms-login button:focus-visible,.proficms-login input:focus-visible{outline:2px solid #83D7EA;outline-offset:2px}
        @media(max-width:639px){.proficms-admin aside{padding-bottom:8px}.proficms-admin aside nav{padding-bottom:12px}.proficms-admin main{padding-left:16px;padding-right:16px}.proficms-admin main>header{align-items:flex-start}.proficms-admin .stats-grid{grid-template-columns:1fr}.proficms-admin .stats-grid>div{border-left:0;border-top:1px solid #DDE2DF;padding:14px 0}.proficms-admin .stats-grid>div:first-child{border-top:0}.proficms-login-card{grid-template-columns:1fr}.proficms-login-intro{min-height:190px}.proficms-login-form{padding:28px 22px}}
        @media(min-width:640px) and (max-width:1023px){.proficms-admin main{padding-left:28px;padding-right:28px}}
      `}</style>
      <div className="mx-auto min-h-screen max-w-[1720px] bg-[rgba(250,250,247,0.72)] lg:grid lg:grid-cols-[228px_minmax(0,1fr)]">
        {/* LEFT RAIL */}
        <aside className="relative flex flex-col border-b border-[#DDE2DF] bg-[#E4F3F6]/95 text-[#263A56] lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
          <div className="flex items-start justify-between px-6 pb-7 pt-7 lg:block lg:px-7 lg:pt-9">
            <div>
              <div className="flex items-center gap-2.5">
                <img src="/proficms-logo-mark.png" alt="" aria-hidden="true" className="h-10 w-10 shrink-0 object-contain" />
                <div className="font-sans text-[20px] font-semibold leading-none tracking-[-0.055em]">Profi<span className="font-serif font-normal italic text-[#304B8E]">CMS</span><sup className="ml-0.5 align-super font-sans text-[8px] font-semibold tracking-normal text-[#304B8E]">™</sup></div>
              </div>
              <p className="mt-3 text-[11px] uppercase tracking-[0.22em] text-[#596A7D]">Personal archive / 2026</p>
            </div>
            <span className="font-serif text-2xl italic text-[#304B8E] lg:hidden">01</span>
          </div>

          <div className="mx-6 h-px bg-[#D5E0E5]" />
          <p className="px-6 pb-3 pt-7 text-[12px] font-semibold uppercase tracking-[0.24em] text-[#596A7D]">Contents</p>
          <nav className="grid grid-cols-2 gap-1 px-3 pb-4 sm:grid-cols-4 lg:grid-cols-1 lg:pb-5">
            {menuItems.map((item, index) => (
              <button key={item.id} onClick={() => setActivePage(item.id)}
                className={`group flex min-w-0 w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors ${activePage === item.id ? "border border-[#C6DDE6] bg-[#E0F2F5] text-[#304B8E] shadow-[inset_3px_0_0_#4688BD]" : "border border-transparent text-[#4D6075] hover:bg-[#EAF5F7] hover:text-[#263A56]"}`}>
                <span className={`w-5 font-serif text-[12px] italic ${activePage === item.id ? "text-[#304B8E]" : "text-[#596A7D]"}`}>0{index + 1}</span>
                <span className="text-[11px] tracking-[0.01em]">{item.label}</span>
                {activePage === item.id && <span className="ml-auto text-[13px]">↗</span>}
              </button>
            ))}
          </nav>

          <div className="mt-auto hidden px-6 pb-7 lg:block">
            <div className="border-t border-[#D5E0E5] pt-5">
              <p className="font-serif text-[18px] italic text-[#586B7E]">A place for the work.</p>
              <p className="mt-2 max-w-[155px] text-[11px] leading-[1.7] text-[#596A7D]">A personal space to shape your profile and keep selected work in order.</p>
              <div className="mt-8 flex items-center justify-between text-[12px] uppercase tracking-[0.18em] text-[#596A7D]"><span>ProfiCMS™</span><span>v.01</span></div>
            </div>
          </div>
        </aside>

        {/* EDITORIAL CANVAS */}
        <main className="min-w-0 px-4 pb-12 sm:px-8 lg:px-10 xl:px-14">
          <header className="flex min-h-[64px] flex-wrap items-center justify-between gap-3 border-b border-[#DDE2DF] py-3">
            <div className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">Index <span className="px-2 text-[#83D7EA]">/</span> {menuItems.find((item) => item.id === activePage)?.label}</div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-[12px] uppercase tracking-[0.16em] text-[#596A7D]"><span className="h-1.5 w-1.5 rounded-full bg-[#4688BD]" /> {user?.username || "Admin"} / Workspace</div>
              <button onClick={onLogout} className="border border-[#D5E0E5] px-3 py-2 text-[12px] uppercase tracking-[0.15em] transition hover:border-[#263A56] hover:bg-[#263A56] hover:text-[#F8F8F1]">Log out ↗</button>
            </div>
          </header>

          <div className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-[11px] ${isOnline ? "border-[#DDE2DF] bg-[#FCFCF7]/75 text-[#596A7D]" : "border-[#D9C6A8] bg-[#F4EBDD] text-[#6F5435]"}`} role="status" aria-live="polite">
            <span>{isOnline ? "ONLINE / Changes can be synchronized." : "OFFLINE / Saved workspace data is read-only; new drafts stay on this device until sync."}</span>
            <button type="button" onClick={() => setActivePage("offline")} className="font-semibold uppercase tracking-[0.12em] underline underline-offset-4">
              {pendingOfflineDrafts.length} pending draft(s) ↗
            </button>
          </div>

          {/* OVERVIEW */}
          {activePage === "overview" && (
            <section className="pt-9 sm:pt-14">
              <div className="relative grid gap-8 border-b-2 border-[#263A56] pb-9 xl:grid-cols-[minmax(0,1fr)_250px] xl:items-end">
                <div>
                  <p className="mb-5 text-[12px] font-semibold uppercase tracking-[0.25em] text-[#596A7D]">Personal content management / Dashboard</p>
                  <h1 className="max-w-[900px] font-sans text-[clamp(30px,4vw,50px)] font-medium leading-[1.04] tracking-[-0.045em]">Manage your<br/><span className="font-serif font-normal italic tracking-[-0.045em] text-[#304B8E]">workspace.</span></h1>
                </div>
                <div className="flex flex-col justify-end xl:pb-1">
                  <p className="max-w-[230px] font-serif text-[20px] leading-[1.18]">One place for the things you make and the story behind them.</p>
                  <p className="mt-5 border-t border-[#DDE2DF] pt-3 text-[12px] uppercase tracking-[0.18em] text-[#596A7D]">Profile · Projects · Media</p>
                </div>
                <span className="absolute right-0 top-0 hidden font-serif text-[12px] italic text-[#596A7D] xl:block">Fig. 01 — Workspace</span>
              </div>

              <div className="stats-grid grid grid-cols-1 border-b border-[#DDE2DF] sm:grid-cols-3">
                <div className="py-5 pr-3 sm:py-7"><p className="text-[12px] uppercase tracking-[0.19em] text-[#596A7D]">Projects</p><p className="mt-2 font-sans text-2xl font-semibold tracking-[-0.06em] sm:text-3xl">{String(projects.length).padStart(2,"0")}</p><p className="mt-1 text-[11px] text-[#596A7D]">In your collection</p></div>
                <div className="border-t border-[#DDE2DF] px-0 py-5 sm:border-l sm:border-t-0 sm:px-7 sm:py-7"><p className="text-[12px] uppercase tracking-[0.19em] text-[#596A7D]">Profile sections</p><p className="mt-2 font-sans text-2xl font-semibold tracking-[-0.06em] sm:text-3xl">{String(sections.length).padStart(2,"0")}</p><p className="mt-1 text-[11px] text-[#596A7D]">Personal details</p></div>
                <div className="border-t border-[#DDE2DF] py-5 sm:border-l sm:border-t-0 sm:pl-7 sm:py-7"><p className="text-[12px] uppercase tracking-[0.19em] text-[#596A7D]">Media files</p><p className="mt-2 font-sans text-2xl font-semibold tracking-[-0.06em] sm:text-3xl">{String(media.length).padStart(2,"0")}</p><p className="mt-1 text-[11px] text-[#596A7D]">Stored locally</p></div>
              </div>

              <div className="grid gap-10 py-9 xl:grid-cols-[1.3fr_0.7fr] xl:gap-14">
                <div>
                  <div className="mb-5 flex items-end justify-between border-b border-[#DDE2DF] pb-3"><div><p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">01 / Selected work</p><h2 className="mt-2 font-serif text-2xl tracking-[-0.05em]">Recent projects</h2></div><button onClick={() => setActivePage("projects")} className="text-[12px] uppercase tracking-[0.15em] text-[#304B8E] hover:underline">All projects ↗</button></div>
                  {loadingProjects ? <p className="py-8 text-xs text-[#596A7D]">Loading projects...</p> : projects.length === 0 ? <div className="border border-dashed border-[#DDE2DF] py-12 text-center"><p className="font-serif text-2xl italic">Nothing here yet.</p><p className="mt-2 text-[12px] text-[#596A7D]">Your projects will appear here.</p></div> : <div className="grid gap-3 sm:grid-cols-2">{projects.slice(0,4).map((project,index)=><article key={project.id} className={`soft-panel flex min-h-[180px] min-w-0 flex-col justify-between p-5 ${index%2===0?"bg-[#F8F8F1]":"bg-[#F5F6EE]"}`}><div className="flex justify-between"><span className="text-[12px] uppercase tracking-[0.17em] text-[#596A7D]">Work / {String(index+1).padStart(2,"0")}</span><span className="font-serif text-lg italic text-[#304B8E]">↗</span></div><div><h3 className="max-w-[300px] font-sans text-[22px] font-semibold uppercase leading-[1] tracking-[-0.045em]">{project.title}</h3><p className="mt-3 line-clamp-2 max-w-[280px] text-[12px] leading-[1.6] text-[#586B7E]">{project.description || "No description added."}</p></div></article>)}</div>}
                </div>

                <div>
                  <div className="mb-5 border-b border-[#DDE2DF] pb-3"><p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">02 / About</p><h2 className="mt-2 font-serif text-2xl tracking-[-0.05em]">Profile notes</h2></div>
                  {loadingProfile ? (
                    <p className="py-6 text-xs text-[#596A7D]">Loading profile...</p>
                  ) : sections.length === 0 ? (
                    <p className="border-t border-[#DDE2DF] py-6 text-xs text-[#596A7D]">
                      No profile information has been added yet.
                    </p>
                  ) : (
                    <div className="border-t border-[#DDE2DF]">
                      {sections.map((section, index) => (
                        <button
                          key={section.id}
                          onClick={() => setActivePage("profile")}
                          className="group w-full border-b border-[#DDE2DF] py-4 text-left transition hover:pl-2"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="text-[12px] uppercase tracking-[0.17em] text-[#596A7D]">
                                {String(index + 1).padStart(2, "0")} / {section.section_name}
                              </p>
                              <p className="mt-1 font-serif text-[19px]">
                                {section.title || section.section_name}
                              </p>
                              <p className="mt-2 whitespace-pre-line text-[12px] leading-[1.75] text-[#586B7E]">
                                {section.content?.trim()
                                  ? section.content
                                  : "No content added yet."}
                              </p>
                            </div>
                            <span className="shrink-0 font-serif text-xl text-[#304B8E] transition-transform group-hover:translate-x-1">
                              ↗
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  <button onClick={()=>setActivePage("profile")} className="mt-5 text-[12px] uppercase tracking-[0.17em] text-[#304B8E] hover:underline">Edit profile ↗</button>
                  <div className="mt-12 border-t-2 border-[#263A56] pt-4"><p className="font-serif text-[24px] italic leading-[1.05]">Good work<br/>deserves a home.</p><p className="mt-3 text-[12px] uppercase tracking-[0.17em] text-[#596A7D]">A personal workspace</p></div>
                </div>
              </div>
            </section>
          )}

          {/* PROFILE EDITOR */}
          {activePage === "profile" && (
            <section className="pt-9 sm:pt-14">
              <div className="mb-8 grid gap-4 border-b border-[#DDE2DF] pb-6 md:grid-cols-[1fr_220px] md:items-end"><div><p className="text-[12px] uppercase tracking-[0.22em] text-[#596A7D]">Personal details / Edit</p><h1 className="mt-4 font-sans text-[clamp(32px,4.2vw,48px)] font-medium leading-[1.04] tracking-[-0.045em]">Your profile</h1></div><p className="max-w-[210px] text-[11px] leading-[1.7] text-[#596A7D]">Update the information that appears on your public profile.</p></div>
              <form onSubmit={handleCreateSection} className="mb-8 grid gap-3 rounded-xl border border-[#DDE2DF] bg-white/70 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><div><label htmlFor="new-section-name" className="mb-1.5 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Section name</label><input id="new-section-name" required maxLength={100} value={newSectionName} onChange={(e)=>setNewSectionName(e.target.value)} placeholder="e.g. Contact, Awards" className="min-h-10 w-full border-b border-[#D5E0E5] bg-transparent px-1 py-2 text-sm outline-none focus:border-[#4688BD]" /></div><div><label htmlFor="new-section-title" className="mb-1.5 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Display title</label><input id="new-section-title" value={newSectionTitle} onChange={(e)=>setNewSectionTitle(e.target.value)} placeholder="Section heading" className="min-h-10 w-full border-b border-[#D5E0E5] bg-transparent px-1 py-2 text-sm outline-none focus:border-[#4688BD]" /></div><button type="submit" className="min-h-10 rounded-lg bg-[#4688BD] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#304B8E]">Add section +</button></form>
              {loadingProfile ? <p className="py-10 text-xs text-[#596A7D]">Loading profile...</p> : sections.length===0 ? <p className="py-10 font-serif text-2xl italic">No profile sections found.</p> : <div className="divide-y divide-[#DDE2DF]">{sections.map((section,index)=><article key={section.id} className="grid gap-5 py-7 md:grid-cols-[145px_minmax(0,1fr)] md:gap-10"><div><p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">Section / 0{index+1}</p><h2 className="mt-2 font-serif text-[25px] capitalize">{section.section_name}</h2><span className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] ${section.status === "published" ? "bg-[#E2F1EC] text-[#2F6F68]" : "bg-[#F4EBDD] text-[#8C653A]"}`}>{section.status || "published"}</span></div><div className="space-y-4"><div><label className="mb-2 block text-[12px] uppercase tracking-[0.17em] text-[#596A7D]">Title</label><input value={section.title||""} onChange={e=>handleProfileChange(section.id,"title",e.target.value)} className="w-full border-b border-[#D5E0E5] bg-transparent px-0 py-3 font-serif text-xl outline-none focus:border-[#4688BD]"/></div><div><label className="mb-2 block text-[12px] uppercase tracking-[0.17em] text-[#596A7D]">Content editor</label><RichTextEditor value={section.content||""} onChange={(value)=>handleProfileChange(section.id,"content",value)} media={media} /></div><div className="flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-[#596A7D]">Publication status<select value={section.status || "published"} onChange={(e)=>handleProfileChange(section.id,"status",e.target.value)} className="rounded-lg border border-[#DDE2DF] bg-white px-3 py-2 text-[11px] text-[#263A56]"><option value="draft">Draft</option><option value="published">Published</option></select></label><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>setPreviewTarget({kind:"section",title:section.title || section.section_name,content:section.content || "",status:section.status || "published"})} className="rounded-lg border border-[#D5E0E5] px-3 py-2 text-[11px] uppercase tracking-[0.12em]">Preview</button><button type="button" onClick={()=>handleDeleteSection(section)} className="rounded-lg border border-[#E5C9C2] px-3 py-2 text-[11px] uppercase tracking-[0.12em] text-[#A54F45]">Delete</button><button onClick={()=>handleSaveProfile(section)} disabled={savingId===section.id} className="rounded-lg bg-[#4688BD] px-4 py-2.5 text-[11px] uppercase tracking-[0.12em] text-white transition hover:bg-[#304B8E] disabled:opacity-50">{savingId===section.id?"Saving...":"Save changes ↗"}</button></div></div></div></article>)}</div>}
            </section>
          )}

          {/* PROJECTS */}
          {activePage === "projects" && (
            <section className="pt-9 sm:pt-14">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#DDE2DF] pb-6"><div><p className="text-[12px] uppercase tracking-[0.22em] text-[#596A7D]">Portfolio / Collection</p><h1 className="mt-4 font-sans text-[clamp(32px,4.2vw,48px)] font-medium leading-[1.04] tracking-[-0.045em]">Your projects</h1></div><p className="max-w-[220px] text-[11px] leading-[1.7] text-[#596A7D]">A record of projects, experiments, and things made along the way.</p></div>
              <form onSubmit={handleProjectSubmit} className="mb-9 grid gap-4 border-y border-[#DDE2DF] py-6 md:grid-cols-2 xl:grid-cols-[1fr_1.2fr_150px_1fr_auto] xl:items-end"><div><label className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Project title</label><input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Name this project" className="min-h-11 w-full border-b border-[#D5E0E5] bg-transparent px-0 py-3 font-serif text-lg outline-none focus:border-[#4688BD]"/></div><div><label className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Description</label><input value={description} onChange={e=>setDescription(e.target.value)} placeholder="A short description" className="min-h-11 w-full border-b border-[#D5E0E5] bg-transparent px-0 py-3 text-[12px] outline-none focus:border-[#4688BD]"/></div><div><label className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Status</label><select value={projectStatus} onChange={(e)=>setProjectStatus(e.target.value)} className="min-h-11 w-full rounded-lg border border-[#DDE2DF] bg-white px-3 text-[12px]"><option value="draft">Draft</option><option value="published">Published</option></select></div><div><label className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Project image</label><select value={projectImagePath} onChange={(e)=>setProjectImagePath(e.target.value)} className="min-h-11 w-full min-w-0 rounded-lg border border-[#DDE2DF] bg-white px-2 text-[11px]"><option value="">No image</option>{media.map((item)=><option key={item.id} value={item.file_path}>{item.file_name}</option>)}</select></div><div className="flex gap-2"><button type="submit" className="min-h-11 rounded-lg bg-[#4688BD] px-4 py-3 text-[11px] uppercase tracking-[0.12em] text-white hover:bg-[#304B8E]">{editingId!==null?"Update ↗":"Add project ↗"}</button>{editingId!==null&&<button type="button" onClick={handleCancelEdit} className="min-h-11 rounded-lg border border-[#D5E0E5] px-3 py-3 text-[11px] uppercase tracking-[0.12em]">Cancel</button>}</div></form>
              <div className="mb-4 flex items-center justify-between"><p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">All projects / {projects.length}</p><span className="text-[11px] text-[#596A7D]">Latest first</span></div>
              {loadingProjects?<p className="py-10 text-xs text-[#596A7D]">Loading projects...</p>:projects.length===0?<div className="border border-dashed border-[#DDE2DF] py-16 text-center"><p className="font-serif text-2xl italic">No projects yet.</p><p className="mt-2 text-[12px] text-[#596A7D]">Add the first one above.</p></div>:<div className="grid gap-px bg-[#DDE2DF] sm:grid-cols-2 xl:grid-cols-3">{projects.map((project,index)=><article key={project.id} className={`flex min-w-0 min-h-[250px] flex-col justify-between p-5 sm:p-6 ${index%3===0?"bg-[#E4F3F6]":index%3===1?"bg-[#F4F5ED]":"bg-[#F1F3EA]"}`}>
                <div className="flex items-start justify-between gap-3"><span className="text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">No. {String(index+1).padStart(2,"0")}</span><span className={`rounded-full px-2.5 py-1 text-[9px] uppercase tracking-[0.1em] ${project.status === "published" ? "bg-[#E2F1EC] text-[#2F6F68]" : "bg-[#F4EBDD] text-[#8C653A]"}`}>{project.status || "published"}</span></div>
                {project.image_path && <img src={assetUrl(project.image_path)} alt={`${project.title} image`} className="mt-4 aspect-[16/9] w-full rounded-lg object-cover" />}
                <div className="mt-5"><h2 className="break-words font-sans text-[22px] font-semibold leading-tight tracking-[-0.045em]">{project.title}</h2><p className="mt-3 max-w-[270px] text-[12px] leading-[1.6] text-[#586B7E]">{project.description||"No description added."}</p><div className="mt-6 flex flex-wrap gap-4 border-t border-[#D5E0E5] pt-3"><button onClick={()=>handleEditProject(project)} className="text-[11px] uppercase tracking-[0.14em] text-[#304B8E] hover:underline">Edit</button><button onClick={()=>setPreviewTarget({kind:"project",title:project.title,content:project.description||"",image_path:project.image_path,status:project.status||"published"})} className="text-[11px] uppercase tracking-[0.14em] text-[#304B8E] hover:underline">Preview</button><button onClick={()=>handleDeleteProject(project)} className="text-[11px] uppercase tracking-[0.14em] text-[#A54F45] hover:underline">Delete</button></div></div></article>)}</div>}
            </section>
          )}

          {/* OFFLINE DRAFTS */}
          {activePage === "offline" && (
            <section className="pt-9 sm:pt-14">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#DDE2DF] pb-6">
                <div>
                  <p className="text-[12px] uppercase tracking-[0.22em] text-[#596A7D]">Local first / IndexedDB</p>
                  <h1 className="mt-4 font-sans text-[clamp(32px,4.2vw,48px)] font-medium leading-[1.04] tracking-[-0.045em]">Offline drafts</h1>
                </div>
                <p className="max-w-[245px] text-[11px] leading-[1.7] text-[#596A7D]">Create a draft without a connection. It is stored in this browser and sent to the API after you reconnect.</p>
              </div>

              <div className="mb-7 rounded-xl border border-[#DDE2DF] bg-[#FCFCF7]/85 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.17em] text-[#596A7D]">Connection status</p>
                    <p className="mt-1 font-serif text-xl">{isOnline ? "You are online." : "You are offline."}</p>
                  </div>
                  <button type="button" onClick={() => syncPendingOfflineDrafts()} disabled={!isOnline || pendingOfflineDrafts.length === 0 || syncingOfflineDrafts} className="min-h-10 rounded-lg bg-[#304B8E] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-[#263A56] disabled:cursor-not-allowed disabled:opacity-40">
                    {syncingOfflineDrafts ? "Syncing..." : "Sync now ↗"}
                  </button>
                </div>
                <p className="mt-3 text-[11px] leading-5 text-[#596A7D]">Pending drafts: <strong>{pendingOfflineDrafts.length}</strong>. Drafts are saved locally first; publishing is always completed by the server after synchronization.</p>
              </div>

              <form onSubmit={handleSaveOfflineDraft} className="mb-9 grid gap-4 border-y border-[#DDE2DF] py-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="offline-draft-kind" className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Draft type</label>
                    <select id="offline-draft-kind" value={offlineDraftKind} onChange={(event) => setOfflineDraftKind(event.target.value)} className="min-h-11 w-full rounded-lg border border-[#DDE2DF] bg-white px-3 text-[12px]">
                      <option value="project">Portfolio project</option>
                      <option value="section">Profile section</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="offline-draft-title" className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Title</label>
                    <input id="offline-draft-title" required maxLength={180} value={offlineDraftTitle} onChange={(event) => setOfflineDraftTitle(event.target.value)} placeholder="Give this draft a title" className="min-h-11 w-full rounded-lg border border-[#DDE2DF] bg-white px-3 text-[12px]" />
                  </div>
                </div>

                {offlineDraftKind === "section" ? (
                  <>
                    <div>
                      <label htmlFor="offline-section-name" className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Section name</label>
                      <input id="offline-section-name" required maxLength={100} value={offlineSectionName} onChange={(event) => setOfflineSectionName(event.target.value)} placeholder="e.g. Awards, Experience" className="min-h-11 w-full rounded-lg border border-[#DDE2DF] bg-white px-3 text-[12px]" />
                    </div>
                    <div>
                      <label htmlFor="offline-section-content" className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Content</label>
                      <textarea id="offline-section-content" rows={5} value={offlineDraftContent} onChange={(event) => setOfflineDraftContent(event.target.value)} placeholder="Write the section content. It will be created as a draft." className="w-full rounded-lg border border-[#DDE2DF] bg-white px-3 py-3 text-[12px] leading-6" />
                    </div>
                  </>
                ) : (
                  <div>
                    <label htmlFor="offline-project-description" className="mb-2 block text-[11px] uppercase tracking-[0.15em] text-[#596A7D]">Description</label>
                    <textarea id="offline-project-description" rows={4} value={offlineProjectDescription} onChange={(event) => setOfflineProjectDescription(event.target.value)} placeholder="Describe the project. It will be created as a draft." className="w-full rounded-lg border border-[#DDE2DF] bg-white px-3 py-3 text-[12px] leading-6" />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-xl text-[11px] leading-5 text-[#596A7D]">This action writes to IndexedDB on this device only. It does not contact the server until you press Sync now or reconnect.</p>
                  <button type="submit" className="min-h-11 rounded-lg bg-[#4688BD] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-[#304B8E]">Save to this device ↗</button>
                </div>
              </form>

              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">Synchronization queue / {pendingOfflineDrafts.length}</p>
                <button type="button" onClick={refreshOfflineDrafts} className="text-[11px] uppercase tracking-[0.12em] text-[#304B8E] underline underline-offset-4">Refresh queue</button>
              </div>
              {pendingOfflineDrafts.length === 0 ? (
                <div className="border border-dashed border-[#DDE2DF] py-14 text-center">
                  <p className="font-serif text-2xl italic">Nothing waiting to sync.</p>
                  <p className="mt-2 text-[12px] text-[#596A7D]">Offline drafts will appear here until the server confirms them.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#DDE2DF] border-y border-[#DDE2DF]">
                  {pendingOfflineDrafts.map((draft) => (
                    <article key={draft.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-[0.15em] text-[#596A7D]">{draft.kind === "section" ? "Profile section" : "Portfolio project"} / Pending</p>
                        <h2 className="mt-1 break-words font-serif text-xl">{draft.payload?.title || "Untitled draft"}</h2>
                        <p className="mt-1 text-[11px] text-[#596A7D]">Saved {new Date(draft.createdAt).toLocaleString()}</p>
                        {draft.lastError && <p className="mt-2 text-[11px] text-[#9A4D41]">Last sync issue: {draft.lastError}</p>}
                      </div>
                      <button type="button" onClick={() => handleRemoveOfflineDraft(draft.localId)} className="rounded-lg border border-[#E5C9C2] px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-[#A54F45]">Remove local draft</button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* MEDIA */}
          {activePage === "media" && (
            <section className="pt-9 sm:pt-14">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#DDE2DF] pb-6"><div><p className="text-[12px] uppercase tracking-[0.22em] text-[#596A7D]">Visual assets / Archive</p><h1 className="mt-4 font-sans text-[clamp(32px,4.2vw,48px)] font-medium leading-[1.04] tracking-[-0.045em]">Media library</h1></div><p className="max-w-[220px] text-[11px] leading-[1.7] text-[#596A7D]">Images uploaded to your local media collection.</p></div>
              <form onSubmit={handleUploadMedia} className="mb-9 flex flex-col gap-5 border-y border-[#DDE2DF] py-6 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[12px] uppercase tracking-[0.19em] text-[#596A7D]">Add to archive</p><p className="mt-2 font-serif text-2xl">Choose an image file</p><p className="mt-1 text-[11px] text-[#596A7D]">JPG / PNG / WEBP / GIF · Maximum 5 MB</p></div><div className="flex flex-wrap items-center gap-2"><label className="max-w-[230px] cursor-pointer truncate border border-[#D5E0E5] px-4 py-3 text-[12px] uppercase tracking-[0.13em] hover:border-[#4688BD]">{selectedFile?selectedFile.name:"Browse files +"}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={e=>setSelectedFile(e.target.files?.[0]||null)}/></label><button type="submit" disabled={!selectedFile||uploading} className="bg-[#4688BD] px-5 py-3 text-[12px] uppercase tracking-[0.17em] text-[#F8F8F1] hover:bg-[#304B8E] disabled:opacity-40">{uploading?"Uploading...":"Upload ↗"}</button></div></form>
              <div className="mb-4 flex items-center justify-between"><p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">Files / {media.length}</p><span className="text-[11px] text-[#596A7D]">Local storage</span></div>
              {loadingMedia?<p className="py-10 text-xs text-[#596A7D]">Loading media...</p>:media.length===0?<div className="border border-dashed border-[#DDE2DF] py-16 text-center"><p className="font-serif text-2xl italic">The archive is empty.</p><p className="mt-2 text-[12px] text-[#596A7D]">Choose an image to add the first entry.</p></div>:<div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 xl:grid-cols-4">{media.map((item,index)=><article key={item.id} className="group"><div className="relative aspect-[4/5] overflow-hidden bg-[#E6F3F6]"><img src={assetUrl(item.file_path)} alt={item.file_name} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"/><div className="absolute inset-x-2 top-2 flex flex-wrap justify-between gap-1"><button onClick={()=>handleSetProfilePhoto(item.id)} disabled={Number(item.is_profile_photo)===1} className="bg-[#4688BD] px-2.5 py-2 text-[10px] uppercase tracking-[0.1em] text-white disabled:bg-[#2F6F68]">{Number(item.is_profile_photo)===1?"Profile photo ✓":"Set profile"}</button><button onClick={()=>setMediaDeleteTarget(item)} className="bg-[#263A56] px-2.5 py-2 text-[10px] uppercase tracking-[0.1em] text-white">Remove</button></div><span className="absolute bottom-2 left-2 bg-[#F8F8F1] px-2 py-1 text-[12px] uppercase tracking-[0.12em] text-[#263A56]">Fig. {String(index+1).padStart(2,"0")}</span></div><div className="mt-2 flex items-start justify-between gap-2"><p className="truncate text-[12px] text-[#586B7E]">{item.file_name}</p><span className="font-serif text-[11px] italic text-[#596A7D]">{String(index+1).padStart(2,"0")}</span></div></article>)}</div>}
            </section>
          )}

          {activePage === "inbox" && (
            <section className="pt-9 sm:pt-14">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#DDE2DF] pb-6"><div><p className="text-[12px] uppercase tracking-[0.22em] text-[#596A7D]">Visitor contact / Inbox</p><h1 className="mt-4 font-sans text-[clamp(30px,4vw,44px)] font-medium leading-[1.04] tracking-[-0.045em]">Messages received</h1></div><p className="text-[12px] text-[#596A7D]">{messages.filter((item) => Number(item.is_read) === 0).length} unread</p></div>
              {!isOnline ? (
                <div className="rounded-xl border border-dashed border-[#D9C6A8] bg-[#F4EBDD] px-5 py-12 text-center">
                  <p className="font-serif text-2xl italic">Inbox requires a connection.</p>
                  <p className="mt-2 text-[12px] leading-6 text-[#6F5435]">Message contents are intentionally not stored on this device for privacy. Reconnect to load the owner's inbox.</p>
                </div>
              ) : loadingMessages ? <p className="py-10 text-sm text-[#596A7D]">Loading messages…</p> : messages.length === 0 ? <div className="rounded-xl border border-dashed border-[#DDE2DF] px-5 py-16 text-center"><p className="font-serif text-2xl italic">Your inbox is quiet.</p><p className="mt-2 text-[12px] text-[#596A7D]">Messages submitted through the public contact form will appear here.</p></div> : <div className="space-y-3">{messages.map((item) => <article key={item.id} className={`rounded-xl border p-4 sm:p-5 ${Number(item.is_read) === 0 ? "border-[#BBD7E6] bg-[#F0F7F8]" : "border-[#DDE2DF] bg-white/80"}`}><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words font-serif text-xl">{item.subject}</h2>{Number(item.is_read) === 0 && <span className="rounded-full bg-[#D9EEF4] px-2 py-1 text-[9px] uppercase tracking-[0.1em] text-[#304B8E]">New</span>}</div><p className="mt-1 break-words text-[12px] text-[#586B7E]">{item.name} · <a href={`mailto:${item.email}`} className="text-[#304B8E] underline">{item.email}</a></p></div><time className="text-[10px] text-[#596A7D]">{item.created_at || ""}</time></div><p className="mt-4 whitespace-pre-line break-words text-[13px] leading-6 text-[#344B62]">{item.message}</p><div className="mt-4 flex flex-wrap gap-3 border-t border-[#DDE2DF] pt-3"><a href={`mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`Re: ${item.subject}`)}`} className="text-[11px] uppercase tracking-[0.12em] text-[#304B8E] hover:underline">Reply by email ↗</a>{Number(item.is_read) === 0 && <button onClick={() => handleMarkMessageRead(item.id)} className="text-[11px] uppercase tracking-[0.12em] text-[#304B8E] hover:underline">Mark as read</button>}<button onClick={() => handleDeleteMessage(item.id)} className="text-[11px] uppercase tracking-[0.12em] text-[#A54F45] hover:underline">Delete</button></div></article>)}</div>}
            </section>
          )}

          <footer className="mt-12 flex flex-wrap justify-between gap-3 border-t border-[#DDE2DF] pt-4 text-[11px] uppercase tracking-[0.12em] text-[#596A7D]"><span>ProfiCMS™ / Personal content manager</span><span>Made to keep things in order · 2026</span></footer>
        </main>
      </div>

      {confirmAction && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#172D50]/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmAction(null); }}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="app-confirm-title" className="w-full max-w-md rounded-2xl border border-[#DDE2DF] bg-[#FCFCF7] p-5 shadow-[0_24px_80px_rgba(23,45,80,.24)] sm:p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F8ECE8] text-lg text-[#A65A4D]">!</div>
            <p className="mt-5 text-[10px] uppercase tracking-[0.2em] text-[#596A7D]">{confirmAction.eyebrow}</p>
            <h3 id="app-confirm-title" className="mt-2 text-xl font-semibold tracking-[-0.03em] text-[#263A56]">{confirmAction.title}</h3>
            <p className="mt-2 text-[12px] leading-6 text-[#596A7D]">{confirmAction.description}</p>
            <div className="mt-6 flex flex-col-reverse gap-2 border-t border-[#DDE2DF] pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setConfirmAction(null)} className="rounded-lg border border-[#D5E0E5] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#586B7E] transition hover:bg-[#F2F5F3]">Cancel</button>
              <button type="button" onClick={async () => { const action = confirmAction; setConfirmAction(null); await action?.onConfirm?.(); }} className="rounded-lg bg-[#304B8E] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-[#263A56]">{confirmAction.confirmLabel || "Confirm"}</button>
            </div>
          </div>
        </div>
      )}

      {previewTarget && <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#172D50]/65 p-4" onClick={() => setPreviewTarget(null)}><div role="dialog" aria-modal="true" aria-labelledby="preview-title" className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DDE2DF] bg-[#FCFCF7] p-5 shadow-2xl sm:p-7" onClick={(e) => e.stopPropagation()}><div className="flex items-start justify-between gap-4 border-b border-[#DDE2DF] pb-4"><div><p className="text-[10px] uppercase tracking-[0.18em] text-[#596A7D]">Preview / {previewTarget.status}</p><h2 id="preview-title" className="mt-2 font-serif text-2xl">{previewTarget.title}</h2></div><button type="button" onClick={() => setPreviewTarget(null)} className="rounded-lg border border-[#DDE2DF] px-3 py-2 text-sm" aria-label="Close preview">×</button></div>{previewTarget.kind === "project" && previewTarget.image_path && <img src={assetUrl(previewTarget.image_path)} alt="Project preview" className="mt-5 aspect-[16/9] w-full rounded-lg object-cover"/>}{previewTarget.kind === "section" ? <RichContent content={previewTarget.content} className="proficms-rich-content mt-5 text-[13px] leading-7 text-[#344B62]"/> : <p className="mt-5 whitespace-pre-line text-[13px] leading-7 text-[#344B62]">{previewTarget.content}</p>}<div className="mt-7 flex justify-end"><button type="button" onClick={() => setPreviewTarget(null)} className="rounded-lg bg-[#4688BD] px-5 py-2.5 text-[11px] uppercase tracking-[0.12em] text-white hover:bg-[#304B8E]">Close preview</button></div></div></div>}

      {/* PROJECT DELETE */}
      {deleteTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172D50]/65 p-4" onClick={()=>!deleting&&setDeleteTarget(null)}><div role="dialog" aria-modal="true" className="w-full max-w-md border-t-4 border-[#263A56] bg-[#F8F8F1] p-7 shadow-2xl" onClick={e=>e.stopPropagation()}><p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">Confirm / Project removal</p><h3 className="mt-5 font-sans text-2xl font-black uppercase leading-none tracking-[-0.06em]">Remove this<br/>project?</h3><p className="mt-4 text-[11px] leading-6 text-[#596A7D]">This will permanently remove <strong className="text-[#263A56]">{deleteTarget.title}</strong> from your collection.</p><div className="mt-8 flex gap-2"><button disabled={deleting} onClick={()=>setDeleteTarget(null)} className="flex-1 border border-[#D5E0E5] px-4 py-3 text-[12px] uppercase tracking-[0.14em]">Keep project</button><button disabled={deleting} onClick={confirmDeleteProject} className="flex-1 bg-[#4688BD] px-4 py-3 text-[12px] uppercase tracking-[0.14em] text-white">{deleting?"Removing...":"Remove project"}</button></div></div></div>}

      {/* MEDIA DELETE */}
      {mediaDeleteTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172D50]/65 p-4" onClick={()=>!deletingMedia&&setMediaDeleteTarget(null)}><div role="dialog" aria-modal="true" className="w-full max-w-md border-t-4 border-[#263A56] bg-[#F8F8F1] p-7 shadow-2xl" onClick={e=>e.stopPropagation()}><p className="text-[12px] uppercase tracking-[0.2em] text-[#596A7D]">Confirm / Media removal</p><h3 className="mt-5 font-sans text-2xl font-black uppercase leading-none tracking-[-0.06em]">Remove this<br/>image?</h3><p className="mt-4 text-[11px] leading-6 text-[#596A7D]">The image and its file on the server will be deleted.</p><p className="mt-4 truncate border-l-2 border-[#4688BD] bg-[#E6F3F6] px-4 py-3 text-[12px]">{mediaDeleteTarget.file_name}</p><div className="mt-8 flex gap-2"><button disabled={deletingMedia} onClick={()=>setMediaDeleteTarget(null)} className="flex-1 border border-[#D5E0E5] px-4 py-3 text-[12px] uppercase tracking-[0.14em]">Keep image</button><button disabled={deletingMedia} onClick={confirmDeleteMedia} className="flex-1 bg-[#4688BD] px-4 py-3 text-[12px] uppercase tracking-[0.14em] text-white">{deletingMedia?"Removing...":"Remove image"}</button></div></div></div>}

      {/* TOAST */}
      {toast && <div className="fixed bottom-4 right-4 z-[70] w-[calc(100%-32px)] max-w-sm border border-[#D5E0E5] bg-[#263A56] p-4 text-[#F8F8F1] shadow-2xl" role="status"><div className="flex items-start gap-3"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${toast.type==="success"?"bg-[#4688BD]":toast.type==="warning"?"bg-[#C39A60]":"bg-[#C17C67]"}`}/><div className="min-w-0 flex-1"><p className="text-[12px] uppercase tracking-[0.18em] text-[#B7DDE5]">{toast.type==="success"?"Saved":toast.type==="warning"?"Check this":"Something went wrong"}</p><p className="mt-1 text-[11px] leading-5">{toast.message}</p></div><button onClick={()=>setToast(null)} className="text-sm text-[#B7DDE5]">×</button></div></div>}
    </div>
  );
}

// AUTHENTICATION GATE
function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      try {
        if (localStorage.getItem(OFFLINE_LOGOUT_KEY) === "1") {
          if (!navigator.onLine) return;
          await apiFetch(LOGOUT_API, { method: "POST" });
          localStorage.removeItem(OFFLINE_LOGOUT_KEY);
          localStorage.removeItem(OFFLINE_USER_KEY);
        }

        const response = await apiFetch(AUTH_API);
        const result = await response.json();

        if (active && response.ok && result.success) {
          setUser(result.user);
          localStorage.setItem(OFFLINE_USER_KEY, JSON.stringify({
            id: result.user.id,
            username: result.user.username,
          }));
        } else if (response.status === 401) {
          localStorage.removeItem(OFFLINE_USER_KEY);
          if (active) setUser(null);
        }
      } catch (error) {
        console.warn("Authentication check failed:", error);
        if (active && !navigator.onLine) {
          try {
            const cachedUser = JSON.parse(localStorage.getItem(OFFLINE_USER_KEY) || "null");
            if (cachedUser?.id && cachedUser?.username && localStorage.getItem(OFFLINE_LOGOUT_KEY) !== "1") {
              setUser(cachedUser);
            }
          } catch {
            localStorage.removeItem(OFFLINE_USER_KEY);
          }
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    checkSession();

    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError("");
    setLoginLoading(true);

    try {
      const response = await apiFetch(LOGIN_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password })
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Login failed. Please try again.");
      }

      setUser(result.user);
      localStorage.setItem(OFFLINE_USER_KEY, JSON.stringify({
        id: result.user.id,
        username: result.user.username,
      }));
      localStorage.removeItem(OFFLINE_LOGOUT_KEY);
      setPassword("");
    } catch (error) {
      const message = error instanceof TypeError
        ? "Couldn't reach the server. Please check that the backend is running and try again."
        : (error.message || "Unable to sign in. Please try again.");
      setLoginError(message);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (navigator.onLine) {
        await apiFetch(LOGOUT_API, { method: "POST" });
        localStorage.removeItem(OFFLINE_LOGOUT_KEY);
      } else {
        // The browser cannot invalidate a server session while offline. Defer it
        // until the next online visit and do not restore this local admin marker.
        localStorage.setItem(OFFLINE_LOGOUT_KEY, "1");
      }
    } catch (error) {
      console.error("Logout request failed:", error);
      localStorage.setItem(OFFLINE_LOGOUT_KEY, "1");
    } finally {
      localStorage.removeItem(OFFLINE_USER_KEY);
      await Promise.allSettled([
        deleteOfflineSnapshot("admin-sections"),
        deleteOfflineSnapshot("admin-projects"),
      ]);
      setUser(null);
      setUsername("");
      setPassword("");
      setShowPassword(false);
      window.history.replaceState({}, "", "/");
    }
  };

  if (authLoading) {
    return (
      <main className="proficms-login relative isolate flex min-h-[100svh] items-center justify-center overflow-hidden bg-[#EFEFE1] px-4 py-8 text-[#263A56] sm:px-6">
        <style>{`.proficms-login::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 12% 12%,rgba(131,215,234,.28),transparent 32%),radial-gradient(ellipse at 88% 86%,rgba(70,136,189,.13),transparent 30%),linear-gradient(135deg,#EFEFE1 0%,#F7F8F2 100%)}.proficms-login::after{content:"";position:fixed;width:420px;height:420px;right:-220px;top:-240px;border:1px solid rgba(48,75,142,.12);border-radius:50%;box-shadow:0 0 0 34px rgba(70,136,189,.035),0 0 0 72px rgba(131,215,234,.04);pointer-events:none;z-index:-1}`}</style>
        <div className="w-full max-w-md rounded-2xl border border-[#DDE2DF] bg-[#FCFCF7]/95 p-7 shadow-[0_18px_55px_rgba(48,75,142,0.08)] sm:p-9">
          <div className="flex items-center gap-3">
            <img src="/proficms-logo-mark.png" alt="" aria-hidden="true" className="h-11 w-11 shrink-0 object-contain" />
            <div><p className="text-[15px] font-semibold tracking-[-0.03em]">ProfiCMS<sup className="ml-0.5 align-super text-[8px] font-semibold tracking-normal text-[#4688BD]">™</sup></p><p className="text-[11px] text-[#596A7D]">Personal content manager</p></div>
          </div>
          <div className="mt-8 flex items-center gap-3 text-[13px] text-[#586B7E]" role="status" aria-live="polite">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#D5E0E5] border-t-[#4688BD]" />Checking your secure session...
          </div>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="proficms-login relative isolate flex min-h-[100svh] items-center justify-center overflow-hidden bg-[#EFEFE1] px-4 py-5 text-[#263A56] sm:px-6 sm:py-8">
        <style>{`
          .proficms-login::before{content:"";position:fixed;inset:0;z-index:-2;pointer-events:none;background:radial-gradient(ellipse at 9% 12%,rgba(131,215,234,.34),transparent 31%),radial-gradient(ellipse at 92% 82%,rgba(70,136,189,.15),transparent 30%),linear-gradient(135deg,#EFEFE1 0%,#F7F8F2 55%,#EEF3F0 100%)}
          .proficms-login::after{content:"";position:fixed;width:430px;height:430px;right:-245px;top:-245px;z-index:-1;border:1px solid rgba(48,75,142,.12);border-radius:50%;box-shadow:0 0 0 34px rgba(70,136,189,.035),0 0 0 72px rgba(131,215,234,.045);pointer-events:none}
          .proficms-login-card{box-shadow:0 24px 70px rgba(48,75,142,.10),0 2px 8px rgba(48,75,142,.035)}
          @media(max-width:767px){.proficms-login-card{max-width:470px}.proficms-login-intro{min-height:190px}.proficms-login-form{padding-top:26px;padding-bottom:27px}}
          @media(max-width:380px){.proficms-login{padding-left:12px;padding-right:12px}.proficms-login-intro{min-height:178px}.proficms-login-form{padding-left:20px;padding-right:20px}}
          @media(prefers-reduced-motion:reduce){.proficms-login *{transition:none!important;animation:none!important}}
        `}</style>

        <div className="proficms-login-card grid w-full max-w-[940px] grid-cols-1 overflow-hidden rounded-[22px] border border-[#DDE2DF] bg-[#FCFCF7] md:grid-cols-[0.92fr_1.08fr]">
          <section className="proficms-login-intro relative flex flex-col justify-between overflow-hidden bg-[#E9F4F4] px-6 py-6 sm:px-9 sm:py-8 md:min-h-[540px] md:px-10 md:py-9">
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#83D7EA]/25 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-20 h-60 w-60 rounded-full bg-[#4688BD]/10 blur-2xl" />
            <a href="/portfolio" className="relative z-10 inline-flex w-fit items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#4688BD] focus-visible:ring-offset-4">
              <img src="/proficms-logo-mark.png" alt="ProfiCMS logo" className="h-10 w-10 shrink-0 object-contain" />
              <span className="text-[17px] font-semibold tracking-[-0.045em] text-[#263A56]">ProfiCMS<sup className="ml-0.5 align-super text-[9px] font-semibold tracking-normal text-[#4688BD]">™</sup></span>
            </a>

            <div className="relative z-10 py-5 md:py-10">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#B9DDE5] bg-white/65 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#304B8E]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4688BD]" /> Personal content manager
              </div>
              <h1 className="max-w-sm text-[25px] font-semibold leading-[1.2] tracking-[-0.035em] text-[#263A56] sm:text-[28px] md:text-[31px]">Your profile, projects, and media — all in one place.</h1>
              <p className="mt-3 max-w-sm text-[13px] leading-[1.75] text-[#586B7E] sm:text-[14px]">A focused space to keep your work organised and present the things you want to share.</p>
            </div>

            <div className="relative z-10 hidden border-t border-[#C9E0E4] pt-4 md:block">
              <div className="flex items-center justify-between gap-3 text-[11px] text-[#586B7E]">
                <span>Private workspace</span><span className="h-1 w-1 rounded-full bg-[#4688BD]"/><span>Admin access only</span>
              </div>
            </div>
          </section>

          <section className="proficms-login-form flex items-center bg-[#FCFCF7] px-6 py-7 sm:px-10 sm:py-9 md:px-12 md:py-10">
            <div className="mx-auto w-full max-w-[370px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#304B8E]">Admin sign in</p>
              <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.04em] text-[#263A56] sm:text-[28px]">Welcome back</h2>
              <p className="mt-2 text-[13px] leading-6 text-[#586B7E]">Sign in to continue to your workspace.</p>

              <form onSubmit={handleLogin} className="mt-7 space-y-4" aria-label="Admin login">
                <div>
                  <label htmlFor="login-username" className="mb-2 block text-[12px] font-medium text-[#41566F]">Username</label>
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck="false"
                    required
                    value={username}
                    onChange={(event) => { setUsername(event.target.value); if (loginError) setLoginError(""); }}
                    aria-invalid={Boolean(loginError)}
                    aria-describedby={loginError ? "login-error" : undefined}
                    className="min-h-[50px] w-full rounded-xl border border-[#D5E0E5] bg-white px-4 py-3 text-[14px] text-[#263A56] outline-none transition placeholder:text-[#586B7E] hover:border-[#AFC7D6] focus:border-[#4688BD] focus:ring-4 focus:ring-[#83D7EA]/25"
                    placeholder="Enter your username"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="mb-2 block text-[12px] font-medium text-[#41566F]">Password</label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(event) => { setPassword(event.target.value); if (loginError) setLoginError(""); }}
                      aria-invalid={Boolean(loginError)}
                      aria-describedby={loginError ? "login-error" : undefined}
                      className="min-h-[50px] w-full rounded-xl border border-[#D5E0E5] bg-white py-3 pl-4 pr-20 text-[14px] text-[#263A56] outline-none transition placeholder:text-[#586B7E] hover:border-[#AFC7D6] focus:border-[#4688BD] focus:ring-4 focus:ring-[#83D7EA]/25"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute inset-y-0 right-2 my-auto min-h-9 rounded-lg px-2.5 text-[11px] font-semibold text-[#304B8E] transition hover:bg-[#EAF5F7] hover:text-[#263A56] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#304B8E]"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div id="login-error" role="alert" aria-live="assertive" className="flex items-start gap-2.5 rounded-xl border border-[#E6CFCB] bg-[#FBF0ED] px-3.5 py-3 text-[12px] leading-5 text-[#8B4E4B]">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border border-[#C9867D] text-[10px] font-bold">!</span>
                    <span>{loginError}</span>
                  </div>
                )}

                <button type="submit" disabled={loginLoading || !username.trim() || !password} className="group flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#304B8E] px-5 py-3 text-[13px] font-semibold text-white shadow-[0_6px_16px_rgba(70,136,189,.18)] transition duration-200 hover:bg-[#263A56] hover:shadow-[0_8px_20px_rgba(48,75,142,.19)] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#83D7EA]/45 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none">
                  {loginLoading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white"/>Signing in...</> : <>Sign in to workspace <span className="transition-transform group-hover:translate-x-0.5" aria-hidden="true">→</span></>}
                </button>
              </form>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E8E3] pt-5">
                <span className="text-[11px] text-[#586B7E]">Just visiting?</span>
                <a href="/portfolio" className="inline-flex min-h-9 items-center rounded-lg text-[12px] font-semibold text-[#263A56] underline-offset-4 transition hover:text-[#304B8E] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#304B8E]">View public portfolio <span className="ml-1" aria-hidden="true">↗</span></a>
              </div>
              <p className="mt-4 text-center text-[10px] tracking-[0.02em] text-[#586B7E]">Secure access · Private admin workspace</p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return <AdminDashboard user={user} onLogout={handleLogout} />;
}

export default App;
