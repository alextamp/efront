import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { Linking } from 'react-native';

import type { Attachment } from '@/types/firestore';
import { storage } from './firebase';
import { schoolPath } from './tenant';
import {
  ALLOWED_DOCUMENT_TYPES,
  safeFileName,
  validateFile,
  type FileProblem,
  type PickedFile,
} from './files';

export interface PickResult {
  files: PickedFile[];
  /** Αρχεία που απορρίφθηκαν και ο λόγος (για μήνυμα στον χρήστη). */
  rejected: { name: string; problem: FileProblem }[];
}

/** Ανοίγει τον επιλογέα αρχείων του συστήματος και φιλτράρει όσα δεν επιτρέπονται. */
export async function pickDocuments(remaining: number): Promise<PickResult> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [...ALLOWED_DOCUMENT_TYPES],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return { files: [], rejected: [] };

  const files: PickedFile[] = [];
  const rejected: PickResult['rejected'] = [];
  for (const asset of result.assets) {
    const file: PickedFile = {
      uri: asset.uri,
      name: asset.name,
      size: asset.size ?? null,
      contentType: asset.mimeType ?? 'application/octet-stream',
    };
    const problem = validateFile(file);
    if (problem) rejected.push({ name: file.name, problem });
    else if (files.length < remaining) files.push(file);
  }
  return { files, rejected };
}

/** Ανεβάζει ένα αρχείο στο Storage και επιστρέφει τα μεταδεδομένα που αποθηκεύονται στο έγγραφο. */
export async function uploadFile(folder: string, file: PickedFile): Promise<Attachment> {
  const response = await fetch(file.uri);
  const blob = await response.blob();
  // Το πραγματικό μέγεθος ελέγχεται ξανά εδώ, γιατί ο picker δεν το δίνει πάντα.
  const problem = validateFile({ size: blob.size, contentType: file.contentType });
  if (problem) throw new Error(`invalid-file:${problem}`);

  // Όλα τα αρχεία ζουν κάτω από το σχολείο: schools/{schoolId}/{folder}/…
  const path = `${schoolPath(folder)}/${Date.now()}_${safeFileName(file.name)}`;
  await uploadBytes(ref(storage, path), blob, { contentType: file.contentType });
  return { path, name: file.name, size: blob.size, contentType: file.contentType };
}

/** Ανοίγει το αρχείο στο πρόγραμμα προβολής της συσκευής (μέσω προσωρινού συνδέσμου λήψης). */
export async function openAttachment(attachment: Pick<Attachment, 'path'>): Promise<void> {
  const url = await getDownloadURL(ref(storage, attachment.path));
  await Linking.openURL(url);
}

/** Διαγραφή αρχείων (best-effort: ένα αρχείο που λείπει δεν σταματά τη διαδικασία). */
export async function deleteFiles(attachments: readonly Pick<Attachment, 'path'>[]): Promise<void> {
  await Promise.allSettled(attachments.map((a) => deleteObject(ref(storage, a.path))));
}

function fromImageAssets(assets: ImagePicker.ImagePickerAsset[], remaining: number): PickResult {
  const files: PickedFile[] = [];
  const rejected: PickResult['rejected'] = [];
  for (const asset of assets) {
    const contentType = asset.mimeType ?? 'image/jpeg';
    const name = asset.fileName ?? `photo_${Date.now()}.${contentType.split('/')[1] ?? 'jpg'}`;
    const file: PickedFile = { uri: asset.uri, name, size: asset.fileSize ?? null, contentType };
    const problem = validateFile(file);
    if (problem) rejected.push({ name, problem });
    else if (files.length < remaining) files.push(file);
  }
  return { files, rejected };
}

/** Επιλογή φωτογραφιών από τη βιβλιοθήκη της συσκευής (συμπίεση 70% ώστε να μένουν κάτω από 10 MB). */
export async function pickPhotos(remaining: number): Promise<PickResult> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: 'images',
    allowsMultipleSelection: remaining > 1,
    selectionLimit: remaining,
    quality: 0.7,
  });
  return result.canceled ? { files: [], rejected: [] } : fromImageAssets(result.assets, remaining);
}

/** Λήψη φωτογραφίας με την κάμερα. Επιστρέφει null αν δεν δοθεί άδεια κάμερας. */
export async function takePhoto(): Promise<PickResult | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.7 });
  return result.canceled ? { files: [], rejected: [] } : fromImageAssets(result.assets, 1);
}

/** Επιλογή τετράγωνου λογοτύπου από τη συλλογή (με περικοπή και συμπίεση ώστε να μένει κάτω από 1 MB). */
export async function pickLogo(): Promise<PickedFile | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: 'images',
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.5,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return {
    uri: asset.uri,
    name: asset.fileName ?? 'logo.jpg',
    size: asset.fileSize ?? null,
    contentType: asset.mimeType ?? 'image/jpeg',
  };
}

export const MAX_LOGO_BYTES = 1024 * 1024;

/** Ανεβάζει το λογότυπο του σχολείου και επιστρέφει τον σύνδεσμο λήψης. */
export async function uploadSchoolLogo(file: PickedFile): Promise<string> {
  const blob = await (await fetch(file.uri)).blob();
  if (blob.size > MAX_LOGO_BYTES) throw new Error('logo-too-big');
  const ext = file.contentType === 'image/png' ? 'png' : 'jpg';
  const logoRef = ref(storage, `${schoolPath('branding')}/logo_${Date.now()}.${ext}`);
  await uploadBytes(logoRef, blob, { contentType: file.contentType });
  return getDownloadURL(logoRef);
}
