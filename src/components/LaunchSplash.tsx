"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const SPLASH_KEY = "dukaan-saathi.splash-shown";

export function LaunchSplash() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY) === "1") return;
    } catch {
      // ignore storage errors
    }
    setVisible(true);
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(SPLASH_KEY, "1");
      } catch {
        // ignore storage errors
      }
      setVisible(false);
    }, 1150);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Loading Dukaan Saathi"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#fff8f0]"
          style={{
            backgroundImage: "url(/brand/splash-bg.jpg)",
            backgroundSize: "cover",
            backgroundPosition: "center top",
          }}
        >
          <div className="flex flex-col items-center justify-center gap-4 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            <motion.img
              src="/brand/mascot.png"
              alt="Dukaan Saathi"
              width={136}
              height={136}
              initial={{ opacity: 0, scale: 0.86, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="h-[136px] w-[136px] select-none drop-shadow-[0_18px_28px_rgba(120,62,18,0.18)]"
            />
            <motion.img
              src="/brand/wordmark.png"
              alt="Dukaan Saathi"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="h-auto w-[210px] max-w-[68vw] select-none drop-shadow-[0_8px_16px_rgba(120,62,18,0.12)]"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
