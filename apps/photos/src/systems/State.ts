import type { PhotoInfo } from './FileManager';
import type { DataSourceMutationBatch, DataSourceOperation, LegendListDataSource } from '@legendapp/list/react-native';
import { observable } from '@legendapp/state';
import type { View } from 'react-native';

export const fullscreenView = {
  current: null as View | null,
};
export const appView = {
  current: null as View | null,
};
export const state = {
  photosViewScrollY: -28,
};
// Define the interface for the fullscreen photo data
export interface FullscreenPhotoData {
  initialPosition: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export const state$ = observable({
  photos: [] as PhotoInfo[],
  selectedPhotoIndex: -1,
  fullscreenPhoto: null as FullscreenPhotoData | null,
  isPhotoFullscreenCoveringControls: false,
  titleBarHovered: false,
  showSettings: false,
  selectedPhoto: () => state$.photos[state$.selectedPhotoIndex.get()],
  openingFolder: false,
});

type MutationListener = (batch: DataSourceMutationBatch) => void;

// Grid and filmstrip read state$.photos by index; photo mutations go through
// setPhotos/deletePhoto so each change publishes its exact operation.
class PhotosDataSource implements LegendListDataSource<PhotoInfo> {
  private readonly listeners = new Set<MutationListener>();
  private revision = 0;

  getLength() {
    return state$.photos.peek().length;
  }

  getItem(index: number) {
    return state$.photos.peek()[index];
  }

  getKey(index: number) {
    return state$.photos.peek()[index].id;
  }

  getRevision() {
    return this.revision;
  }

  subscribe(listener: MutationListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  publish(previousLength: number, operations: DataSourceOperation[]) {
    const previousRevision = this.revision;
    this.revision += 1;
    const batch: DataSourceMutationBatch = {
      length: this.getLength(),
      operations,
      previousLength,
      previousRevision,
      revision: this.revision,
    };
    this.listeners.forEach((listener) => listener(batch));
  }
}

export const photosDataSource = new PhotosDataSource();

export function setPhotos(photos: PhotoInfo[]) {
  const previousLength = photosDataSource.getLength();
  state$.photos.set(photos);
  // Reloading a folder keeps its photo IDs, so a new list resets rather than re-inserting them.
  photosDataSource.publish(previousLength, [{ type: 'reset' }]);
}

/** Deletes the photo with `photoId` if it is still in the open folder's list. */
export function deletePhoto(photoId: string) {
  const photos = [...state$.photos.peek()];
  const index = photos.findIndex((photo) => photo.id === photoId);
  if (index === -1) return;
  const previousLength = photos.length;
  photos.splice(index, 1);
  state$.photos.set(photos);
  photosDataSource.publish(previousLength, [{ type: 'splice', index, deleteCount: 1, insertCount: 0 }]);

  // Selection follows its photo; a deleted selection moves to the next photo, else the new last one.
  const selected = state$.selectedPhotoIndex.peek();
  if (index < selected || selected >= photos.length) {
    state$.selectedPhotoIndex.set(selected - 1);
  }
}
