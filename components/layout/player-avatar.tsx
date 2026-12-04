"use client";

import { resolveAvatarSrc } from "@/lib/constants/avatars";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface PlayerAvatarProps {
  name: string;
  avatarUrl?: string | null;
  avatarPreset?: string | null;
  size?: "sm" | "default" | "lg";
  className?: string;
  fallbackClassName?: string;
}

export function PlayerAvatar({
  name,
  avatarUrl,
  avatarPreset,
  size = "default",
  className,
  fallbackClassName,
}: PlayerAvatarProps) {
  const src = resolveAvatarSrc(avatarUrl, avatarPreset);
  const initials =
    name
      .split(" ")
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "BG";

  return (
    <Avatar size={size} className={className}>
      <AvatarImage src={src} alt={name} />
      <AvatarFallback
        className={cn(
          "bg-primary/20 font-bold text-primary",
          fallbackClassName
        )}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}
