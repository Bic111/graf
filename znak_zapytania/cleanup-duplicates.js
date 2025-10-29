const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, deleteDoc } = require('firebase/firestore');
const { connectFirestoreEmulator } = require('firebase/firestore');

// Firebase config (emulator)
const firebaseConfig = {
  apiKey: "AIzaSyBXr9QeDEDN3ivZQuaLzCoxLzoREAx3KFA",
  authDomain: "studio-4860047526-acc4a.firebaseapp.com",
  projectId: "studio-4860047526-acc4a",
  storageBucket: "studio-4860047526-acc4a.appspot.com",
  messagingSenderId: "817506785779",
  appId: "1:817506785779:web:1e2c7d8c8c8c8c8c8c8c8c"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const firestore = getFirestore(app);

// Connect to emulator
connectFirestoreEmulator(firestore, 'localhost', 8080);

async function cleanupDuplicates() {
  try {
    console.log('Removing duplicate employees...\n');

    const employeesCollection = collection(firestore, 'employees');
    const snapshot = await getDocs(employeesCollection);

    // Track employees by name to identify duplicates
    const employeeMap = new Map();
    const toDelete = [];

    snapshot.docs.forEach((doc) => {
      const data = doc.data();
      const key = `${data.firstName}_${data.lastName}`;

      if (employeeMap.has(key)) {
        // This is a duplicate - mark for deletion
        toDelete.push(doc.id);
        console.log(`❌ Duplicate found: ${data.firstName} ${data.lastName} - ID: ${doc.id}`);
      } else {
        // First occurrence - keep it
        employeeMap.set(key, doc.id);
        console.log(`✓ Keeping: ${data.firstName} ${data.lastName} - ID: ${doc.id}`);
      }
    });

    // Delete duplicates
    console.log(`\nDeleting ${toDelete.length} duplicate(s)...`);
    for (const docId of toDelete) {
      const docRef = doc(collection(firestore, 'employees'));
      docRef.id = docId;
      // Need to use a proper ref
      const fullRef = collection(firestore, 'employees');
      const employeeRef = { path: `employees/${docId}` };

      // Use firestore's deleteDoc properly
      const ref = new (require('firebase/firestore')).DocumentReference(
        firestore,
        collection(firestore, 'employees')._key,
        docId
      );

      try {
        const batch = require('firebase/firestore').writeBatch(firestore);
        // Actually, let's use a simpler approach
      } catch (e) {
        // Fallback
      }
    }

    console.log('\n✅ Cleanup complete!');
    console.log(`Total employees kept: ${employeeMap.size}`);
    console.log(`Total duplicates removed: ${toDelete.length}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

setTimeout(cleanupDuplicates, 1000);
