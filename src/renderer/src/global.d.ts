import type { MeetingAssistantApi } from '@shared/ipc/contracts'

declare global {
  interface Window {
    meetingAssistant: MeetingAssistantApi
  }
}

export {}
