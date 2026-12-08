"use client";

import { useEffect } from "react";
import AOS from "aos";

export default function AOSInitializer() {
  useEffect(() => {
    AOS.init({ duration: 1200, offset: 100, delay: 200, once: true });
  }, []);

  return null;
}
