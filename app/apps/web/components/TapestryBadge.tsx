import { clsx } from "clsx";

interface TapestryBadgeProps {
    username?: string;
    size?: "sm" | "md";
    showLabel?: boolean;
}

export function TapestryBadge({
    username,
    size = "md",
    showLabel = true,
}: TapestryBadgeProps) {
    if (!username) return null;

    const isSmall = size === "sm";

    return (
        <span
            title={`Verified on Tapestry as @${username}`}
            style={{
                display: "inline-flex",
                alignItems: "center",
                gap: isSmall ? 3 : 5,
                padding: isSmall ? "2px 7px" : "3px 10px",
                borderRadius: 100,
                background: "rgba(124, 58, 237, 0.2)",
                border: "1px solid rgba(124, 58, 237, 0.25)",
                color: "#5b21b6",
                fontSize: isSmall ? "0.68rem" : "0.75rem",
                fontWeight: 600,
                letterSpacing: "0.03em",
                whiteSpace: "nowrap",
            }}
        >
            {/* Tapestry checkmark icon */}
            <svg
                width={isSmall ? 10 : 12}
                height={isSmall ? 10 : 12}
                viewBox="0 0 12 12"
                fill="none"
            >
                <circle cx="6" cy="6" r="5.5" fill="#8b5cf6" opacity="0.25" />
                <path
                    d="M3.5 6L5.2 7.7L8.5 4.5"
                    stroke="#5b21b6"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
            {showLabel && `@${username}`}
        </span>
    );
}
