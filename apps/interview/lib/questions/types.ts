export type Question = {
  id: string;
  /** Shown as a filter and a progress group on both surfaces. A new topic needs no other registration. */
  topic: string;
  title: string;
  minutes: number;
  prompt: string;
  code?: string;
  choices: string[];
  answer: number;
  explanation: string;
  followup?: string;
  format?: 'prediction';
};
