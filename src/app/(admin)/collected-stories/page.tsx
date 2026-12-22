"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

const CLOUDINARY_CLOUD_NAME = "o50exsmo";
const CLOUDINARY_UPLOAD_PRESET = "kolpolipi_thumb";
const CLOUDINARY_FOLDER = "kolpolipi/thumbnails";
const COLLECTED_WRITER_ID = "admin_collected";
const COLLECTED_BY_LABEL = "Collected by Kolpo Lipi";

type EditorScreen = "CHOICE" | "EXISTING_PICKER" | "EDITOR";

interface ExistingStorySummary {
  title: string;
  category: string;
  maxChapter: number;
  nextChapter: number;
  thumbnailUrl: string;
  lastUpdatedAt: number;
}

function sanitizeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "story";
}

async function processAndCompressThumbnail(file: File): Promise<{
  blob: Blob;
  ratioLabel: string;
  previewUrl: string;
}> {
  const bitmap = await createImageBitmap(file);
  const srcW = bitmap.width;
  const srcH = bitmap.height;
  const srcRatio = srcW / Math.max(1, srcH);

  const targets: Array<[string, number]> = [
    ["16:9", 16 / 9],
    ["4:3", 4 / 3],
    ["1:1", 1],
  ];

  let bestLabel = "16:9";
  let bestRatio = 16 / 9;
  let bestDiff = Infinity;
  for (const [label, r] of targets) {
    const diff = Math.abs(srcRatio - r);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestLabel = label;
      bestRatio = r;
    }
  }

  let cropW = srcW;
  let cropH = srcH;
  let sx = 0;
  let sy = 0;
  if (srcRatio > bestRatio) {
    cropH = srcH;
    cropW = Math.max(1, Math.round(srcH * bestRatio));
    sx = Math.floor((srcW - cropW) / 2);
  } else {
    cropW = srcW;
    cropH = Math.max(1, Math.round(srcW / bestRatio));
    sy = Math.floor((srcH - cropH) / 2);
  }

  const targetW = Math.min(1080, cropW);
  const targetH = Math.max(1, Math.round((targetW * cropH) / cropW));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.drawImage(bitmap, sx, sy, cropW, cropH, 0, 0, targetW, targetH);

  let quality = 0.84;
  let blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Compress failed"))),
      "image/jpeg",
      quality
    );
  });

  while (blob.size > 260 * 1024 && quality > 0.58) {
    quality -= 0.06;
    blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Compress failed"))),
        "image/jpeg",
        quality
      );
    });
  }

  const previewUrl = URL.createObjectURL(blob);
  return { blob, ratioLabel: bestLabel, previewUrl };
}

async function uploadToCloudinary(blob: Blob): Promise<string> {
  const formData = new FormData();
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", CLOUDINARY_FOLDER);
  formData.append("file", blob, "thumbnail.jpg");

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: "POST", body: formData }
  );
  if (!res.ok) {
    throw new Error(`আপলোড ব্যর্থ (কোড: ${res.status})`);
  }
  const data = await res.json();
  const url = String(data?.secure_url || data?.url || "").trim();
  if (!url.startsWith("http")) {
    throw new Error("সঠিক থাম্বনেইল URL পাওয়া যায়নি");
  }
  return url;
}

export default function CollectedStoriesPage() {
  const [screen, setScreen] = useState<EditorScreen>("CHOICE");
  const [isExistingStoryMode, setIsExistingStoryMode] = useState(false);

  // Existing stories picker state
  const [existingStories, setExistingStories] = useState<ExistingStorySummary[]>([]);
  const [loadingStories, setLoadingStories] = useState(false);
  const [storySearch, setStorySearch] = useState("");

  // Editor state
  const [storyTitle, setStoryTitle] = useState("");
  const [category, setCategory] = useState("রোমান্টিক");
  const [nextChapterNumber, setNextChapterNumber] = useState(1);
  const [inheritedThumbnailUrl, setInheritedThumbnailUrl] = useState("");
  const [content, setContent] = useState("");
  const [sourceCredit, setSourceCredit] = useState("");
  const [isLastChapter, setIsLastChapter] = useState(false);

  // Thumbnail upload state
  const [thumbBlob, setThumbBlob] = useState<Blob | null>(null);
  const [thumbPreviewUrl, setThumbPreviewUrl] = useState("");
  const [uploadedThumbnailUrl, setUploadedThumbnailUrl] = useState("");
  const [thumbRatioInfo, setThumbRatioInfo] = useState(
    "16:9, 4:3 বা 1:1 রেশিওর ছবি দিন; অটো-ক্রপ হয়ে আপলোড হবে।"
  );
  const [uploadStatus, setUploadStatus] = useState("সিলেক্ট করা হয়নি");
  const [isUploadingThumb, setIsUploadingThumb] = useState(false);
  const [showRetryThumb, setShowRetryThumb] = useState(false);

  // Preview & submit state
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [content]);

  const draftKey = useMemo(() => {
    const modeTag = isExistingStoryMode
      ? `existing_${sanitizeKey(storyTitle)}`
      : `new_${sanitizeKey(storyTitle)}`;
    return `kolpolipi_collected_draft_${modeTag}`;
  }, [isExistingStoryMode, storyTitle]);

  // Auto-save draft
  useEffect(() => {
    if (screen !== "EDITOR") return;
    const timer = setTimeout(() => {
      if (!storyTitle.trim() && !content.trim() && !uploadedThumbnailUrl.trim()) return;
      try {
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            storyTitle,
            category,
            nextChapterNumber,
            content,
            sourceCredit,
            uploadedThumbnailUrl,
            isLastChapter,
            savedAt: Date.now(),
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [
    screen,
    draftKey,
    storyTitle,
    category,
    nextChapterNumber,
    content,
    sourceCredit,
    uploadedThumbnailUrl,
    isLastChapter,
  ]);

  function loadDraftIfExists(targetKey: string) {
    try {
      const raw = localStorage.getItem(targetKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.content) setContent(String(parsed.content));
      if (parsed.sourceCredit) setSourceCredit(String(parsed.sourceCredit));
      if (typeof parsed.isLastChapter === "boolean") setIsLastChapter(parsed.isLastChapter);
      if (parsed.uploadedThumbnailUrl) {
        const url = String(parsed.uploadedThumbnailUrl);
        setUploadedThumbnailUrl(url);
        setThumbPreviewUrl(url);
        setUploadStatus("আপলোড সম্পন্ন (ড্রাফট)");
      }
    } catch {
      // ignore
    }
  }

  function clearDraft(targetKey: string) {
    try {
      localStorage.removeItem(targetKey);
    } catch {
      // ignore
    }
  }

  function startNewStoryEditor() {
    setIsExistingStoryMode(false);
    setStoryTitle("");
    setCategory("রোমান্টিক");
    setNextChapterNumber(1);
    setInheritedThumbnailUrl("");
    setContent("");
    setSourceCredit("");
    setIsLastChapter(false);
    setThumbBlob(null);
    setThumbPreviewUrl("");
    setUploadedThumbnailUrl("");
    setUploadStatus("সিলেক্ট করা হয়নি");
    setShowRetryThumb(false);
    setStatusBanner(null);
    setScreen("EDITOR");
  }

  async function openExistingStoriesPicker() {
    setScreen("EXISTING_PICKER");
    setLoadingStories(true);
    setStatusBanner(null);

    try {
      const q = query(
        collection(db, "chapters"),
        where("writerId", "==", COLLECTED_WRITER_ID)
      );
      const snap = await getDocs(q);

      const grouped = new Map<
        string,
        {
          docs: Array<Record<string, unknown>>;
        }
      >();

      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const title = String(data.storyTitle || "").trim();
        if (!title) return;
        const entry = grouped.get(title) || { docs: [] };
        entry.docs.push(data);
        grouped.set(title, entry);
      });

      const list: ExistingStorySummary[] = [];
      grouped.forEach(({ docs }, title) => {
        const finished = docs.some(
          (d) => d.isCompleted === true || d.isLastChapter === true
        );
        if (finished) return;

        let maxChap = 0;
        let thumb = "";
        let cat = "রোমান্টিক";
        let lastUpdated = 0;

        for (const d of docs) {
          const chNum = Number(d.chapterNumber || 0);
          if (Number.isFinite(chNum) && chNum > maxChap) maxChap = chNum;
          const tUrl = String(d.thumbnailUrl || "").trim();
          if (!thumb && tUrl) thumb = tUrl;
          const cVal = String(d.category || "").trim();
          if (cVal) cat = cVal;
          const created = Number(d.createdAt || 0);
          if (created > lastUpdated) lastUpdated = created;
        }

        list.push({
          title,
          category: cat,
          maxChapter: maxChap,
          nextChapter: Math.max(1, maxChap + 1),
          thumbnailUrl: thumb,
          lastUpdatedAt: lastUpdated,
        });
      });

      list.sort((a, b) => b.lastUpdatedAt - a.lastUpdatedAt);
      setExistingStories(list);
    } catch (err) {
      console.error(err);
      setStatusBanner("আগের কালেক্টেড গল্পের তালিকা লোড করা যায়নি।");
    } finally {
      setLoadingStories(false);
    }
  }

  function selectExistingStory(item: ExistingStorySummary) {
    setIsExistingStoryMode(true);
    setStoryTitle(item.title);
    setCategory(item.category);
    setNextChapterNumber(item.nextChapter);
    setInheritedThumbnailUrl(item.thumbnailUrl);
    setUploadedThumbnailUrl(item.thumbnailUrl);
    setThumbPreviewUrl(item.thumbnailUrl);
    setThumbBlob(null);
    setUploadStatus(
      item.thumbnailUrl
        ? "আগের পর্বের থাম্বনেইল অটোমেটিক যুক্ত হবে"
        : "আগের পর্বের থাম্বনেইল তথ্য যুক্ত হবে"
    );
    setShowRetryThumb(false);
    setContent("");
    setSourceCredit("");
    setIsLastChapter(false);
    setStatusBanner(null);
    setScreen("EDITOR");
    loadDraftIfExists(`kolpolipi_collected_draft_existing_${sanitizeKey(item.title)}`);
  }

  async function runThumbnailUpload(blobToUpload: Blob) {
    setIsUploadingThumb(true);
    setShowRetryThumb(false);
    setUploadStatus("থাম্বনেইল আপলোড হচ্ছে...");
    try {
      const url = await uploadToCloudinary(blobToUpload);
      setUploadedThumbnailUrl(url);
      setUploadStatus("থাম্বনেইল আপলোড সম্পন্ন");
      setShowRetryThumb(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "আপলোড ব্যর্থ";
      setUploadStatus(`আপলোড ব্যর্থ: ${msg}`);
      setShowRetryThumb(true);
    } finally {
      setIsUploadingThumb(false);
    }
  }

  async function handleThumbnailChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatusBanner("শুধুমাত্র ইমেজ ফাইল নির্বাচন করুন।");
      return;
    }

    setStatusBanner(null);
    setIsUploadingThumb(true);
    setUploadStatus("ছবি ক্রপ ও কম্প্রেস হচ্ছে...");

    try {
      const { blob, ratioLabel, previewUrl } = await processAndCompressThumbnail(file);
      setThumbBlob(blob);
      setThumbPreviewUrl(previewUrl);
      const kb = Math.round(blob.size / 1024);
      setThumbRatioInfo(`${ratioLabel} রেশিওতে ক্রপ হয়েছে (~${kb} KB)`);
      await runThumbnailUpload(blob);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "ছবি প্রসেস করা যায়নি";
      setIsUploadingThumb(false);
      setUploadStatus(msg);
      setShowRetryThumb(true);
    }
  }

  async function handlePublishChapter() {
    const cleanTitle = storyTitle.trim();
    const cleanContent = content.trim();
    if (!cleanTitle || !cleanContent) {
      setStatusBanner("গল্পের নাম এবং গল্পের লেখা পূরণ করুন।");
      return;
    }
    if (isUploadingThumb) {
      setStatusBanner("থাম্বনেইল আপলোড শেষ হওয়া পর্যন্ত অপেক্ষা করুন।");
      return;
    }

    const finalThumb = isExistingStoryMode
      ? inheritedThumbnailUrl || uploadedThumbnailUrl
      : uploadedThumbnailUrl;

    setIsSubmitting(true);
    setStatusBanner(null);

    const chapterNum = Math.max(1, Number(nextChapterNumber) || 1);
    const nowMs = Date.now();

    try {
      const chapterDoc = {
        writerId: COLLECTED_WRITER_ID,
        userId: COLLECTED_WRITER_ID,
        writerName: "Kolpo Lipi",
        storyTitle: cleanTitle,
        category: category.trim() || "রোমান্টিক",
        chapterNumber: chapterNum,
        chapterTitle: `পর্ব ${chapterNum}`,
        title: `পর্ব ${chapterNum}`,
        body: cleanContent,
        content: cleanContent,
        thumbnailUrl: finalThumb || "",
        isLocked: true,
        isLastChapter,
        isCompleted: isLastChapter,
        isCollected: true,
        collectedBy: COLLECTED_BY_LABEL,
        sourceCredit: sourceCredit.trim(),
        revenueEligible: false,
        approvalStatus: "APPROVED",
        createdAt: nowMs,
        updatedAt: serverTimestamp(),
      };

      await addDoc(collection(db, "chapters"), chapterDoc);

      const storyDocId = `${COLLECTED_WRITER_ID}_${sanitizeKey(cleanTitle)}`;
      await setDoc(
        doc(db, "stories", storyDocId),
        {
          storyId: storyDocId,
          writerId: COLLECTED_WRITER_ID,
          writerName: "Kolpo Lipi",
          title: cleanTitle,
          category: category.trim() || "রোমান্টিক",
          thumbnailUrl: finalThumb || "",
          lastChapterNumber: chapterNum,
          isCompleted: isLastChapter,
          isCollected: true,
          collectedBy: COLLECTED_BY_LABEL,
          revenueEligible: false,
          approvalStatus: "APPROVED",
          updatedAt: nowMs,
        },
        { merge: true }
      );

      clearDraft(draftKey);
      setShowPreviewModal(false);
      setStatusBanner(
        `"${cleanTitle}" — পর্ব ${chapterNum} প্রকাশ হয়েছে (${COLLECTED_BY_LABEL})।`
      );
      setScreen("CHOICE");
    } catch (err) {
      console.error(err);
      setStatusBanner("প্রকাশ করতে সমস্যা হয়েছে। Firestore Rules চেক করুন।");
    } finally {
      setIsSubmitting(false);
    }
  }

  const filteredExisting = existingStories.filter((item) =>
    item.title.toLowerCase().includes(storySearch.trim().toLowerCase())
  );

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">✍️ কালেক্টেড গল্প (Collected)</h1>
          <p className="text-sm text-slate-600">
            <span className="italic font-medium">{COLLECTED_BY_LABEL}</span> • রাইটার আর্নিংয়ে যুক্ত হবে না
          </p>
        </div>

        {screen !== "CHOICE" && (
          <button
            type="button"
            onClick={() => setScreen("CHOICE")}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← ফিরে যান
          </button>
        )}
      </div>

      {statusBanner && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-900">
          {statusBanner}
        </div>
      )}

      {screen === "CHOICE" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">আপনি কী করতে চান?</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={startNewStoryEditor}
              className="rounded-xl bg-[#1877f2] px-4 py-3.5 text-sm font-bold text-white hover:bg-blue-700 transition"
            >
              ✨ নতুন গল্প লিখুন
            </button>
            <button
              type="button"
              onClick={openExistingStoriesPicker}
              className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3.5 text-sm font-bold text-slate-800 hover:bg-slate-100 transition"
            >
              📚 আগের গল্পের নতুন পর্ব লিখুন
            </button>
          </div>
        </div>
      )}

      {screen === "EXISTING_PICKER" && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <input
            type="text"
            value={storySearch}
            onChange={(e) => setStorySearch(e.target.value)}
            placeholder="🔍 গল্পের নাম দিয়ে খুঁজুন..."
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />

          {loadingStories ? (
            <p className="text-sm text-slate-500">গল্পের তালিকা লোড হচ্ছে...</p>
          ) : filteredExisting.length === 0 ? (
            <p className="text-sm text-slate-500">
              নতুন পর্ব লেখার মতো কোনো অসম্পূর্ণ কালেক্টেড গল্প পাওয়া যায়নি।
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredExisting.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => selectExistingStory(item)}
                  className="w-full text-left rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 hover:bg-blue-50 hover:border-blue-300 transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-slate-900">📖 {item.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      ক্যাটাগরি: {item.category} • সর্বশেষ পর্ব: {item.maxChapter}
                    </div>
                  </div>
                  <span className="rounded-lg bg-blue-100 text-blue-800 px-3 py-1 text-xs font-bold shrink-0">
                    পর্ব {item.nextChapter} লিখুন
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {screen === "EDITOR" && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-4 py-2.5 text-sm">
            <span className="font-bold text-slate-900">
              {isExistingStoryMode ? `গল্প: ${storyTitle}` : "নতুন কালেক্টেড গল্প"}
            </span>
            <span className="font-semibold text-[#1877f2]">
              পর্ব নম্বর: {nextChapterNumber} (অটো)
            </span>
          </div>

          {!isExistingStoryMode ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  গল্পের নাম
                </label>
                <input
                  type="text"
                  value={storyTitle}
                  onChange={(e) => setStoryTitle(e.target.value)}
                  placeholder="যেমন: রাতের ট্রেন"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  ক্যাটাগরি
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="রোমান্টিক">রোমান্টিক</option>
                  <option value="থ্রিলার">থ্রিলার</option>
                  <option value="রহস্য">রহস্য</option>
                  <option value="ইমোশনাল">ইমোশনাল</option>
                  <option value="ভৌতিক">ভৌতিক</option>
                  <option value="অন্যান্য">অন্যান্য</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-600 bg-blue-50/70 border border-blue-100 rounded-lg px-3.5 py-2">
              ক্যাটাগরি: <strong>{category}</strong> • {uploadStatus}
            </div>
          )}

          {!isExistingStoryMode && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-4">
              <label className="block text-sm font-semibold text-slate-800">
                🖼️ থাম্বনেইল আপলোড
              </label>
              <p className="text-xs text-slate-500">{thumbRatioInfo}</p>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept="image/*"
                  disabled={isUploadingThumb}
                  onChange={handleThumbnailChange}
                  className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                />
                {showRetryThumb && thumbBlob && (
                  <button
                    type="button"
                    disabled={isUploadingThumb}
                    onClick={() => runThumbnailUpload(thumbBlob)}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    🔄 আবার আপলোড করুন
                  </button>
                )}
              </div>

              <div className="text-xs font-medium text-slate-700">
                স্ট্যাটাস: {uploadStatus}
              </div>

              {thumbPreviewUrl && (
                <img
                  src={thumbPreviewUrl}
                  alt="Thumbnail preview"
                  className="h-36 w-60 rounded-lg object-cover border border-slate-200"
                />
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              সোর্স / ক্রেডিট নোট (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={sourceCredit}
              onChange={(e) => setSourceCredit(e.target.value)}
              placeholder="যেমন: পুরোনো সংকলন / আর্কাইভ"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-slate-700">
                গল্পের লেখা
              </label>
              <span className="text-xs text-slate-500">শব্দসংখ্যা: {wordCount}</span>
            </div>
            <textarea
              rows={12}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="এখানে গল্পের লেখা লিখুন বা পেস্ট করুন..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={isLastChapter}
              onChange={(e) => setIsLastChapter(e.target.checked)}
            />
            এটি এই গল্পের শেষ পর্ব (গল্প সমাপ্ত হিসেবে মার্ক হবে)
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={isUploadingThumb || isSubmitting}
              onClick={() => setShowPreviewModal(true)}
              className="rounded-lg bg-[#1877f2] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isUploadingThumb ? "থাম্বনেইল আপলোড হচ্ছে..." : "👀 প্রিভিউ ও প্রকাশ করুন"}
            </button>
            <button
              type="button"
              onClick={() => {
                clearDraft(draftKey);
                setContent("");
                setSourceCredit("");
                setStatusBanner("ড্রাফট মুছে ফেলা হয়েছে।");
              }}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              🗑️ ড্রাফট মুছুন
            </button>
          </div>
        </div>
      )}

      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900">👀 প্রকাশের আগে প্রিভিউ</h3>
            {thumbPreviewUrl && (
              <img
                src={thumbPreviewUrl}
                alt="Preview"
                className="h-40 w-full rounded-lg object-cover border border-slate-200"
              />
            )}
            <div className="text-sm space-y-1 text-slate-700">
              <div><strong>গল্প:</strong> {storyTitle.trim()}</div>
              <div><strong>পর্ব:</strong> পর্ব {nextChapterNumber}</div>
              <div><strong>ক্যাটাগরি:</strong> {category}</div>
              <div><strong>ক্রেডিট:</strong> {COLLECTED_BY_LABEL}</div>
              <div><strong>শব্দসংখ্যা:</strong> {wordCount}</div>
              <div><strong>শেষ পর্ব:</strong> {isLastChapter ? "হ্যাঁ" : "না"}</div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowPreviewModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                এডিটে ফিরুন
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handlePublishChapter}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {isSubmitting ? "প্রকাশ হচ্ছে..." : "নিশ্চিত ও প্রকাশ করুন"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
