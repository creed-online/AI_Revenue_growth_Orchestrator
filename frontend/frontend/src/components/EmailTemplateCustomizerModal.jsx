import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchIntegrations,
  updateIntegrations,
  previewEmailTemplate,
  testSmtpIntegration,
} from "../api/client";
import { useAuth } from "../context/AuthContext";
import { fireCelebrationConfetti } from "../utils/confetti";
import {
  X,
  Sparkles,
  Paintbrush,
  Eye,
  Send,
  CheckCircle2,
  Smartphone,
  Monitor,
  Palette,
  Type,
  Layout,
  RefreshCw,
  Sliders,
  ShieldCheck,
} from "lucide-react";

const PRESET_COLORS = [
  { name: "Cyber Emerald", hex: "#2dd4a8" },
  { name: "Terra Coral", hex: "#D97757" },
  { name: "Sky Pulse", hex: "#38bdf8" },
  { name: "Electric Violet", hex: "#8b5cf6" },
  { name: "Amber Glow", hex: "#f59e0b" },
  { name: "Neon Rose", hex: "#f43f5e" },
];

export default function EmailTemplateCustomizerModal({ isOpen, onClose }) {
  const queryClient = useQueryClient();
  const { merchant } = useAuth();
  const [previewDevice, setPreviewDevice] = useState("desktop"); // "desktop" | "mobile"
  const [statusMessage, setStatusMessage] = useState(null);

  // Form State
  const [brandName, setBrandName] = useState("");
  const [headerTitle, setHeaderTitle] = useState("Exclusive Offer Just for You");
  const [bodyText, setBodyText] = useState(
    "We noticed it might be time to restock your favorites. Enjoy a special discount on your next order."
  );
  const [ctaText, setCtaText] = useState("Claim 15% OFF Now");
  const [theme, setTheme] = useState("dark");
  const [accentColor, setAccentColor] = useState("#2dd4a8");
  const [footerText, setFooterText] = useState("");
  const [testEmail, setTestEmail] = useState("");

  const [renderedPreview, setRenderedPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);

  // Load merchant integration settings
  const { data: integrations } = useQuery({
    queryKey: ["integrations"],
    queryFn: fetchIntegrations,
    enabled: isOpen,
  });

  useEffect(() => {
    if (integrations) {
      const cfg = integrations.templateConfig || {};
      setBrandName(
        cfg.brandName ||
        integrations.smtp?.senderName ||
        integrations.merchantBusinessName ||
        merchant?.businessName ||
        "Your Store"
      );
      if (cfg.headerTitle) setHeaderTitle(cfg.headerTitle);
      if (cfg.body) setBodyText(cfg.body);
      if (cfg.ctaText) setCtaText(cfg.ctaText);
      if (cfg.theme) setTheme(cfg.theme);
      if (cfg.accentColor) setAccentColor(cfg.accentColor);
      if (cfg.footerText) setFooterText(cfg.footerText);

      setTestEmail(integrations.smtp?.senderEmail || integrations.smtp?.user || merchant?.email || "");
    }
  }, [integrations, merchant]);

  // Update Live Preview
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const updatePreview = async () => {
      try {
        setPreviewLoading(true);
        setPreviewError(null);
        const res = await previewEmailTemplate({
          merchantName: brandName || merchant?.businessName || "Your Store",
          headerTitle,
          body: bodyText,
          ctaText,
          discountPercent: 15,
          productName: "Organic Whey Protein 1kg",
          accentColor,
          theme,
          footerText,
        });
        if (isMounted && res?.html) {
          setRenderedPreview(res);
        } else if (isMounted && res?.error) {
          setPreviewError(res.error);
        }
      } catch (err) {
        console.error("Preview render failed:", err);
        if (isMounted) {
          setPreviewError(err.response?.data?.error || err.message || "Failed to render template preview");
        }
      } finally {
        if (isMounted) setPreviewLoading(false);
      }
    };

    const timeout = setTimeout(updatePreview, 150);
    return () => {
      isMounted = false;
      clearTimeout(timeout);
    };
  }, [isOpen, brandName, headerTitle, bodyText, ctaText, theme, accentColor, footerText, merchant]);

  // Save Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      const templateConfig = {
        brandName,
        headerTitle,
        body: bodyText,
        ctaText,
        theme,
        accentColor,
        footerText,
      };
      return updateIntegrations({
        templateConfig,
        selectedTemplate: JSON.stringify(templateConfig),
        smtp: {
          senderName: brandName,
        },
      });
    },
    onSuccess: () => {
      fireCelebrationConfetti();
      setStatusMessage({ type: "success", text: "✔ Template preferences saved for all future campaigns!" });
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      setTimeout(() => setStatusMessage(null), 4000);
    },
    onError: (err) => {
      setStatusMessage({ type: "error", text: `Failed to save: ${err.message}` });
    },
  });

  // Test Email Mutation
  const testEmailMutation = useMutation({
    mutationFn: async () => {
      if (!testEmail) throw new Error("Please provide a destination email address");
      return testSmtpIntegration({
        targetEmail: testEmail,
        senderName: brandName,
      });
    },
    onSuccess: (res) => {
      if (res.success) {
        setStatusMessage({ type: "success", text: `✔ Live test email dispatched to ${testEmail}!` });
      } else {
        setStatusMessage({ type: "error", text: `Test failed: ${res.error}` });
      }
      setTimeout(() => setStatusMessage(null), 5000);
    },
    onError: (err) => {
      setStatusMessage({ type: "error", text: `Dispatch error: ${err.message}` });
    },
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="relative flex flex-col w-full max-w-6xl max-h-[92vh] rounded-2xl border border-[rgba(220,205,185,0.18)] bg-[#12110F] shadow-[0_20px_60px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-[rgba(220,205,185,0.12)] bg-[#181714] px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(220,205,185,0.2)] text-white shadow-sm"
              style={{ backgroundColor: `${accentColor}20`, borderColor: `${accentColor}50` }}
            >
              <Paintbrush className="h-4 w-4" style={{ color: accentColor }} />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <span>Email Template Studio & Customizer</span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border"
                  style={{
                    backgroundColor: `${accentColor}18`,
                    color: accentColor,
                    borderColor: `${accentColor}40`,
                  }}
                >
                  Live Customizer
                </span>
              </h2>
              <p className="text-xs text-[#9E978E]">
                Customize your brand colors, headline, body text, and CTA buttons with real-time responsive preview.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9E978E] hover:bg-[#272520] hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Status Notification */}
        {statusMessage && (
          <div
            className={`px-6 py-2.5 text-xs font-semibold flex items-center justify-between ${
              statusMessage.type === "success"
                ? "bg-emerald-950/80 text-emerald-300 border-b border-emerald-500/30"
                : "bg-rose-950/80 text-rose-300 border-b border-rose-500/30"
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-xs opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {/* Main Content: Split Studio */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] flex-1 overflow-hidden">
          {/* Left Panel: Form Controls */}
          <div className="flex flex-col overflow-y-auto p-6 space-y-6 border-r border-[rgba(220,205,185,0.1)] custom-scrollbar">
            {/* 1. Brand Identity */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-[#E5A93C] uppercase tracking-wider flex items-center gap-2">
                <Type className="h-3.5 w-3.5" /> Brand Identity & Header
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#DDD6CD] mb-1.5">
                    Store / Brand Name
                  </label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="e.g. Acme Coffee Co."
                    className="w-full rounded-xl border border-[rgba(220,205,185,0.15)] bg-[#1A1916] px-3.5 py-2 text-xs text-white placeholder-[#6E685F] focus:border-[#2dd4a8] focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#DDD6CD] mb-1.5">
                    Header Title
                  </label>
                  <input
                    type="text"
                    value={headerTitle}
                    onChange={(e) => setHeaderTitle(e.target.value)}
                    placeholder="Exclusive Restock Offer"
                    className="w-full rounded-xl border border-[rgba(220,205,185,0.15)] bg-[#1A1916] px-3.5 py-2 text-xs text-white placeholder-[#6E685F] focus:border-[#2dd4a8] focus:outline-none transition"
                  />
                </div>
              </div>
            </div>

            {/* 2. Visual Palette & Theme */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-[#E5A93C] uppercase tracking-wider flex items-center gap-2">
                <Palette className="h-3.5 w-3.5" /> Theme & Brand Colors
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Theme Mode */}
                <div>
                  <label className="block text-xs font-semibold text-[#DDD6CD] mb-1.5">
                    Template Theme
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTheme("dark")}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        theme === "dark"
                          ? "border-[#2dd4a8] bg-[#2dd4a8]/10 text-white"
                          : "border-[rgba(220,205,185,0.15)] bg-[#1A1916] text-[#9E978E] hover:text-white"
                      }`}
                    >
                      <div className="h-3 w-3 rounded-full bg-[#0c121c] border border-white/20" />
                      <span>Dark Theme</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTheme("light")}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        theme === "light"
                          ? "border-[#2dd4a8] bg-[#2dd4a8]/10 text-white"
                          : "border-[rgba(220,205,185,0.15)] bg-[#1A1916] text-[#9E978E] hover:text-white"
                      }`}
                    >
                      <div className="h-3 w-3 rounded-full bg-white border border-gray-400" />
                      <span>Light Theme</span>
                    </button>
                  </div>
                </div>

                {/* Accent Color Picker */}
                <div>
                  <label className="block text-xs font-semibold text-[#DDD6CD] mb-1.5">
                    Accent Color ({accentColor})
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 flex-1">
                      {PRESET_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setAccentColor(c.hex)}
                          className={`h-7 w-7 rounded-lg transition-transform ${
                            accentColor.toLowerCase() === c.hex.toLowerCase()
                              ? "scale-110 ring-2 ring-white"
                              : "hover:scale-105 opacity-80 hover:opacity-100"
                          }`}
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                        />
                      ))}
                    </div>
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded-lg border-0 bg-transparent"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Copy & Call-to-Action */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-[#E5A93C] uppercase tracking-wider flex items-center gap-2">
                <Sliders className="h-3.5 w-3.5" /> Message Content & CTA
              </h3>

              <div>
                <label className="block text-xs font-semibold text-[#DDD6CD] mb-1.5">
                  Body Message Format
                </label>
                <textarea
                  rows={3}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder="Custom message body text..."
                  className="w-full rounded-xl border border-[rgba(220,205,185,0.15)] bg-[#1A1916] p-3 text-xs text-white placeholder-[#6E685F] focus:border-[#2dd4a8] focus:outline-none transition custom-scrollbar"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#DDD6CD] mb-1.5">
                    CTA Button Label
                  </label>
                  <input
                    type="text"
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    placeholder="Claim 15% OFF Now"
                    className="w-full rounded-xl border border-[rgba(220,205,185,0.15)] bg-[#1A1916] px-3.5 py-2 text-xs text-white placeholder-[#6E685F] focus:border-[#2dd4a8] focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#DDD6CD] mb-1.5">
                    Custom Footer Tagline
                  </label>
                  <input
                    type="text"
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    placeholder="e.g. Free expedited shipping on all refills."
                    className="w-full rounded-xl border border-[rgba(220,205,185,0.15)] bg-[#1A1916] px-3.5 py-2 text-xs text-white placeholder-[#6E685F] focus:border-[#2dd4a8] focus:outline-none transition"
                  />
                </div>
              </div>
            </div>

            {/* 4. Live Test Sender */}
            <div className="rounded-2xl border border-[rgba(220,205,185,0.12)] bg-[#181714] p-4 space-y-3">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Send className="h-3.5 w-3.5 text-[#2dd4a8]" /> Send Instant Preview to My Inbox
              </h4>
              <p className="text-[11px] text-[#9E978E]">
                Test how this customized template renders in real email clients (Gmail, Apple Mail, Outlook).
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="your.email@gmail.com"
                  className="flex-1 rounded-xl border border-[rgba(220,205,185,0.15)] bg-[#12110F] px-3 py-2 text-xs text-white placeholder-[#6E685F] focus:border-[#2dd4a8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => testEmailMutation.mutate()}
                  disabled={testEmailMutation.isPending || !testEmail}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#272520] border border-[rgba(220,205,185,0.2)] px-3.5 py-2 text-xs font-bold text-white hover:border-[#2dd4a8] hover:text-[#2dd4a8] transition disabled:opacity-50"
                >
                  {testEmailMutation.isPending ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Send Test</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel: Live Interactive Preview */}
          <div className="flex flex-col bg-[#0a0a08] overflow-hidden">
            {/* Preview Toolbar */}
            <div className="flex items-center justify-between border-b border-[rgba(220,205,185,0.1)] bg-[#141310] px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Eye className="h-3.5 w-3.5 text-[#2dd4a8]" />
                <span>Live Rendered Email Preview</span>
                {previewLoading && (
                  <RefreshCw className="h-3 w-3 animate-spin text-[#9E978E]" />
                )}
              </div>

              {/* Device Selector */}
              <div className="flex items-center gap-1 rounded-lg border border-[rgba(220,205,185,0.1)] bg-[#1A1916] p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice("desktop")}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    previewDevice === "desktop"
                      ? "bg-[#2dd4a8] text-[#12110F]"
                      : "text-[#9E978E] hover:text-white"
                  }`}
                >
                  <Monitor className="h-3 w-3" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice("mobile")}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    previewDevice === "mobile"
                      ? "bg-[#2dd4a8] text-[#12110F]"
                      : "text-[#9E978E] hover:text-white"
                  }`}
                >
                  <Smartphone className="h-3 w-3" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            {/* Email Preview Frame */}
            <div className="flex-1 overflow-y-auto p-4 flex items-center justify-center bg-[#070b12]/60 custom-scrollbar">
              <div
                className={`transition-all duration-300 w-full overflow-hidden rounded-2xl shadow-2xl ${
                  previewDevice === "mobile" ? "max-w-[360px]" : "max-w-[560px]"
                }`}
              >
                {renderedPreview?.html ? (
                  <iframe
                    title="Live Template Preview"
                    srcDoc={renderedPreview.html}
                    className="w-full min-h-[520px] rounded-2xl border border-[rgba(220,205,185,0.15)] bg-transparent"
                    style={{ height: "540px" }}
                  />
                ) : previewError ? (
                  <div className="flex flex-col items-center justify-center p-8 text-center text-[#f43f5e] bg-[#1a1114] rounded-2xl border border-rose-500/20">
                    <p className="text-xs font-bold mb-1">Preview Generation Failed</p>
                    <p className="text-[11px] text-[#9E978E] mb-3">{previewError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewLoading(true);
                        setPreviewError(null);
                        previewEmailTemplate({
                          merchantName: brandName || merchant?.businessName || "Your Store",
                          headerTitle,
                          body: bodyText,
                          ctaText,
                          discountPercent: 15,
                          productName: "Organic Whey Protein 1kg",
                          accentColor,
                          theme,
                          footerText,
                        })
                          .then((res) => {
                            if (res?.html) setRenderedPreview(res);
                            else if (res?.error) setPreviewError(res.error);
                          })
                          .catch((err) => {
                            setPreviewError(err.response?.data?.error || err.message || "Failed to load preview");
                          })
                          .finally(() => setPreviewLoading(false));
                      }}
                      className="rounded-lg bg-rose-500/20 border border-rose-500/30 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/30 transition"
                    >
                      Retry Rendering
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-12 text-center text-[#9E978E]">
                    <RefreshCw className="h-6 w-6 animate-spin mb-2 text-[#2dd4a8]" />
                    <p className="text-xs">Rendering live template preview...</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-[rgba(220,205,185,0.12)] bg-[#181714] px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs text-[#9E978E]">
            <ShieldCheck className="h-4 w-4 text-[#2dd4a8]" />
            <span>Changes apply automatically to all future AI campaign executions.</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[rgba(220,205,185,0.2)] bg-[#201E1A] px-4 py-2 text-xs font-semibold text-[#DDD6CD] hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2dd4a8] to-[#059669] px-5 py-2 text-xs font-bold text-[#070b12] shadow-[0_0_20px_rgba(45,212,168,0.4)] hover:brightness-110 transition disabled:opacity-60"
            >
              {saveMutation.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>Save Template Preferences</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}