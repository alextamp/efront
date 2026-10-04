import { setGlobalOptions } from 'firebase-functions/options';

// Όλες οι functions στην ίδια περιοχή με τον client (βλ. src/lib/functions.ts της εφαρμογής).
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });

export { createUser } from './createUser';
export { linkParentStudent } from './linkParentStudent';
export { resetUserPassword, updateUser } from './updateUser';
export { enrollInClass, leaveClass } from './enrollment';
export { onMessageCreated, sendClassBroadcast, startConversation } from './messaging';
export {
  notifyAbsences,
  onAnnouncementCreated,
  onAssignmentCreated,
  onHomeworkCreated,
} from './notifications';
export { dueReminders } from './dueReminders';
