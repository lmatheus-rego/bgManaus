import type { Game, ListingType, Message, Profile, UserGame } from "@/types/database";

export interface BazarListing extends UserGame {
  listing_type: Exclude<ListingType, "none">;
  game: Game;
  seller: Profile;
}

export interface InboxThreadListing {
  id: string;
  listing_type: ListingType;
  price: number | null;
  condition: string | null;
  photos: string[];
  game: Game | null;
}

export interface InboxThread {
  threadKey: string;
  otherUser: Profile;
  userGameId: string | null;
  listing: InboxThreadListing | null;
  messages: Message[];
  lastMessage: Message;
}
