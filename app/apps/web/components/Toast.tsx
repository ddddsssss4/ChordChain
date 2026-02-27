"use client";

import { useEffect, useState } from "react";
import { X, CheckCircle, AlertCircle } from "lucide-react";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
    id: string;
    message: string;
    type: ToastType;
}

let toastListeners: ((toasts: ToastItem[]) => void)[] = [];
let toastingItems: ToastItem[] = [];

export const toast = {
    show: (message: string, type: ToastType = "info") => {
        const id = Math.random().toString(36).substr(2, 9);
        toastingItems = [...toastingItems, { id, message, type }];
        toastListeners.forEach((listener) => listener(toastingItems));

        setTimeout(() => {
            toast.dismiss(id);
        }, 4000);
    },
    success: (message: string) => toast.show(message, "success"),
    error: (message: string) => toast.show(message, "error"),
    info: (message: string) => toast.show(message, "info"),
    dismiss: (id: string) => {
        toastingItems = toastingItems.filter((t) => t.id !== id);
        toastListeners.forEach((listener) => listener(toastingItems));
    },
};

export function ToastContainer() {
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    useEffect(() => {
        const listener = (newToasts: ToastItem[]) => {
            setToasts([...newToasts]);
        };
        toastListeners.push(listener);
        return () => {
            toastListeners = toastListeners.filter((l) => l !== listener);
        };
    }, []);

    if (toasts.length === 0) return null;

    return (
        <div
            style={{
                position: "fixed",
                bottom: 24,
                left: 24,
                zIndex: 9999,
                display: "flex",
                flexDirection: "column",
                gap: 12,
                pointerEvents: "none",
            }}
        >
            {toasts.map((t) => (
                <div
                    key={t.id}
                    style={{
                        pointerEvents: "auto",
                        background: "var(--surface)",
                        border: "1px solid var(--border)",
                        padding: "14px 18px",
                        borderRadius: "var(--radius-lg)",
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
                        minWidth: 280,
                        maxWidth: 400,
                        animation: "slideInLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards",
                    }}
                >
                    {t.type === "success" && <CheckCircle size={20} color="#10b981" />}
                    {t.type === "error" && <AlertCircle size={20} color="#f43f5e" />}
                    {t.type === "info" && <AlertCircle size={20} color="#3b82f6" />}

                    <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--text)", flex: 1, lineHeight: 1.4 }}>
                        {t.message}
                    </p>

                    <button
                        onClick={() => toast.dismiss(t.id)}
                        style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: 4,
                            color: "var(--muted)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: "50%",
                        }}
                    >
                        <X size={16} />
                    </button>
                    <style jsx>{`
                        @keyframes slideInLeft {
                            from { transform: translateX(-100%); opacity: 0; }
                            to { transform: translateX(0); opacity: 1; }
                        }
                    `}</style>
                </div>
            ))}
        </div>
    );
}
