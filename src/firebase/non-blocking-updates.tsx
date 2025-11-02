'use client';
    
import {
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  CollectionReference,
  DocumentReference,
  SetOptions,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import {FirestorePermissionError} from '@/firebase/errors';
import { logger } from '@/lib/logger';

/**
 * Initiates a setDoc operation for a document reference.
 * Does NOT await the write operation internally.
 */
export function setDocumentNonBlocking<T extends Record<string, any>>(docRef: DocumentReference, data: T, options: SetOptions) {
  setDoc(docRef, data, options).catch(error => {
    logger.error('[FirestoreUpdates:setDocumentNonBlocking] Błąd operacji setDoc:', error);
    errorEmitter.emit(
      'permission-error',
      new FirestorePermissionError({
        path: docRef.path,
        operation: 'write', // or 'create'/'update' based on options
        requestResourceData: data,
      })
    )
  })
  // Execution continues immediately
}


/**
 * Initiates an addDoc operation for a collection reference.
 * Does NOT await the write operation internally.
 * Returns the Promise for the new doc ref, but typically not awaited by caller.
 */
export function addDocumentNonBlocking<T extends Record<string, any>>(colRef: CollectionReference, data: T) {
  const promise = addDoc(colRef, data)
    .catch(error => {
      logger.error('[FirestoreUpdates:addDocumentNonBlocking] Błąd operacji addDoc:', error);
      errorEmitter.emit(
        'permission-error',
        new FirestorePermissionError({
          path: colRef.path,
          operation: 'create',
          requestResourceData: data,
        })
      )
    });
  return promise;
}


/**
 * Initiates an updateDoc operation for a document reference.
 * Uses setDoc with merge: true to create the document if it doesn't exist,
 * or update it if it does. Does NOT await the write operation internally.
 */
export function updateDocumentNonBlocking<T extends Record<string, any>>(docRef: DocumentReference, data: Partial<T>) {
  setDoc(docRef, data, { merge: true })
    .catch(error => {
      logger.error('[FirestoreUpdates:updateDocumentNonBlocking] Błąd operacji aktualizacji (merge):', error);
      errorEmitter.emit(
        'permission-error',
        new FirestorePermissionError({
          path: docRef.path,
          operation: 'update',
          requestResourceData: data,
        })
      )
    });
}


/**
 * Initiates a deleteDoc operation for a document reference.
 * Does NOT await the write operation internally.
 */
export function deleteDocumentNonBlocking(docRef: DocumentReference) {
  deleteDoc(docRef)
    .catch(error => {
      logger.error('[FirestoreUpdates:deleteDocumentNonBlocking] Błąd operacji deleteDoc:', error);
      errorEmitter.emit(
        'permission-error',
        new FirestorePermissionError({
          path: docRef.path,
          operation: 'delete',
        })
      )
    });
}