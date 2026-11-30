// Everything the participant app needs from the server. The app only talks to this interface,
// so it can be tested with demo_backend.ts and run without a server for design previews.

import type {
  HeadPoint, LinePosition, LineStatus, LiveSignal, MaskChannel, Message, Mode, OperatorStatus, ParticipantEvent, PushSubscriptionInfo,
} from '@nickii/shared';
import type { Consent } from './agreement';

export interface Backend {
  /** Signs in (anonymous account, kept on the phone). Returns the account id. */
  signIn(): Promise<string>;
  /** True when this account has accepted the agreement. */
  hasAgreed(): Promise<boolean>;
  /** Records the consent (migration 0004 record_consent). ageConfirmed must be true. */
  acceptAgreement(version: string, platform: string, consent: Consent): Promise<void>;
  /** The participant's code (pseudonym) and current archive choice, for the Info screen. */
  myInfo(): Promise<{ code: string; archiveQuotesOk: boolean }>;
  /** Switch the optional "quotes in the public archive" consent on or off. */
  setArchiveQuotes(ok: boolean): Promise<void>;
  /** Deletes this participant's account and everything attached to it (GDPR Art. 17). */
  deleteMyData(): Promise<void>;
  /** "Report": tells Nickii something was wrong (App Store Guideline 1.2). */
  report(reason: string): Promise<void>;
  savePushSubscription(sub: PushSubscriptionInfo): Promise<void>;

  /** Measured server clock offset (server - local) in ms, or null if it failed. */
  measureClockOffset(): Promise<number | null>;

  loadMessages(): Promise<Message[]>;
  sendMessage(body: string, inputMethod: Message['input_method']): Promise<Message>;
  /** Called for every new message in this participant's thread (including their own). */
  onMessage(cb: (m: Message) => void): Unsubscribe;

  loadStatus(): Promise<OperatorStatus>;
  /** Nickii's published head scan (OperatorStatus.head_version). */
  loadHead(version: string): Promise<HeadPoint[]>;
  onStatus(cb: (s: OperatorStatus) => void): Unsubscribe;

  loadLine(): Promise<LinePosition | null>;
  /** Called when Nickii changes this participant's line entry. */
  onLineChange(cb: (status: LineStatus) => void): Unsubscribe;
  lineArrive(): Promise<void>;
  lineLeave(): Promise<void>;

  insertEvents(events: ParticipantEvent[]): Promise<void>;
  /** Signalling channel for the live video of this participant's transmission. */
  liveSignal(participantId: string): LiveSignal;
  /** Live mask frames (Nickii's face as dots) during this participant's transmission. */
  maskChannel(participantId: string): MaskChannel;
  /** "I am here": every 30 s while open, and once when hidden. */
  reportPresence(visible: boolean, mode: Mode, platform: string): Promise<void>;

  /** Realtime connection state, for the OFFLINE status. */
  onConnection(cb: (online: boolean) => void): Unsubscribe;
}

export type Unsubscribe = () => void;
