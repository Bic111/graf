const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');
const { connectFirestoreEmulator } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: "AIzaSyBXr9QeDEDN3ivZQuaLzCoxLzoREAx3KFA",
  authDomain: "studio-4860047526-acc4a.firebaseapp.com",
  projectId: "studio-4860047526-acc4a",
  storageBucket: "studio-4860047526-acc4a.appspot.com",
  messagingSenderId: "817506785779",
  appId: "1:817506785779:web:1e2c7d8c8c8c8c8c8c8c8c"
};

const app = initializeApp(firebaseConfig);
const firestore = getFirestore(app);
connectFirestoreEmulator(firestore, 'localhost', 8080);

async function checkEmployees() {
  try {
    const employeesCollection = collection(firestore, 'employees');
    const snapshot = await getDocs(employeesCollection);

    console.log(`\n📋 Total employees in database: ${snapshot.size}\n`);
    console.log('Employee IDs and names:');
    console.log('═'.repeat(70));

    snapshot.docs.forEach((doc) => {
      const data = doc.data();
      console.log(`ID: ${doc.id}`);
      console.log(`   Name: ${data.firstName} ${data.lastName}`);
      console.log(`   Role: ${data.role}`);
      console.log('');
    });

    console.log('═'.repeat(70));
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

setTimeout(checkEmployees, 1000);
