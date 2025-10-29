const { initializeApp } = require('firebase/app');
const { getFirestore, collection, addDoc, doc, setDoc } = require('firebase/firestore');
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

// New employees data
const employees = [
  { firstName: 'Beste', lastName: 'Gibas', role: 'Kierownik', skills: ['Nadzór', 'POS', 'Zarządzanie'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Agnieszka', lastName: 'Merszałek', role: 'Z-ca kierownika', skills: ['Nadzór', 'POS', 'Zastępstwo'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Małgorzata', lastName: 'Korus', role: 'SSK', skills: ['POS', 'Obsługa klienta', 'Nadzór'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Anna', lastName: 'Przybysz', role: 'SSK', skills: ['POS', 'Obsługa klienta', 'Nadzór'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Martyna', lastName: 'Ziemińska', role: 'SSK', skills: ['POS', 'Obsługa klienta', 'Nadzór'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Klaudia', lastName: 'Borecka', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Angelika', lastName: 'Chabowska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Anna', lastName: 'Frąckowska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Paulina', lastName: 'Jakusz-Gostomska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Agnieszka', lastName: 'Karczewska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Karolina', lastName: 'Koseda', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Sylwia', lastName: 'Panek', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Bożena', lastName: 'Stosik', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Magdalena', lastName: 'Talaska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Dorota', lastName: 'Zawadzka', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
];

async function addEmployees() {
  try {
    console.log('Creating employees collection and adding employees...\n');

    // Create a reference to the employees collection
    const employeesCollection = collection(firestore, 'employees');

    // Add each employee
    for (let i = 0; i < employees.length; i++) {
      const employee = employees[i];
      const docRef = await addDoc(employeesCollection, employee);
      console.log(`✓ [${i + 1}/15] Added: ${employee.firstName} ${employee.lastName} (${employee.role}) - ID: ${docRef.id}`);
    }

    console.log('\n✅ All 15 employees added successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error adding employees:', error);
    process.exit(1);
  }
}

// Run after a short delay to ensure connection
setTimeout(addEmployees, 1000);
