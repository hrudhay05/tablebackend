// // /**
// //  * Import function triggers from their respective submodules:
// //  *
// //  * const {onCall} = require("firebase-functions/v2/https");
// //  * const {onDocumentWritten} = require("firebase-functions/v2/firestore");
// //  *
// //  * See a full list of supported triggers at https://firebase.google.com/docs/functions
// //  */

// // const {onRequest} = require("firebase-functions/v2/https");
// // const logger = require("firebase-functions/logger");

// // // Create and deploy your first functions
// // // https://firebase.google.com/docs/functions/get-started

// // // exports.helloWorld = onRequest((request, response) => {
// // //   logger.info("Hello logs!", {structuredData: true});
// // //   response.send("Hello from Firebase!");
// // // });
// const functions = require('firebase-functions');
// const admin = require('firebase-admin');
// const nodemailer = require('nodemailer');
// const { parse } = require('json2csv');

// admin.initializeApp();

// // 1. Setup your Gmail Transporter (no spaces in password)
// const transporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: {
//     user: 'devojuhrudhay190@gmail.com', 
//     pass: 'dshllnyxrmuvdoxe', // ✅ App Password without spaces
//   }
// });

// exports.sendSensorDataByEmail = functions.pubsub.schedule('every 24 hours').onRun(async (context) => {
//   try {
//     // 2. Fetch sensor data
//     const sensorSnapshot = await admin.database().ref('sensor_history').once('value');
//     const sensorData = sensorSnapshot.val();

//     if (!sensorData) {
//       console.log('No sensor data available.');
//       return null;
//     }

//     // 3. Convert sensor data to CSV
//     const csv = parse(sensorData);

//     // 4. Fetch users' emails
//     const usersSnapshot = await admin.database().ref('users').once('value');
//     const users = usersSnapshot.val();

//     if (!users) {
//       console.log('No users found.');
//       return null;
//     }

//     const userEmails = Object.values(users).map(user => user.email);
//     console.log('User Emails:', userEmails);

//     // 5. Send email to each user
//     const emailPromises = userEmails.map(email => {
//       const mailOptions = {
//         from: 'devojuhrudhay190@gmail.com',
//         to: email,
//         subject: `Sensor Data Report - ${new Date().toLocaleDateString()}`,
//         text: 'Attached is the latest sensor data report.',
//         attachments: [
//           {
//             filename: 'sensor_data.csv',
//             content: csv
//           }
//         ]
//       };
//       return transporter.sendMail(mailOptions);
//     });

//     await Promise.all(emailPromises);
//     console.log('Emails sent to all users successfully.');

//     // 6. Delete the sensor data after sending
//     await admin.database().ref('sensor_history').remove();
//     console.log('Sensor data deleted after sending.');

//     return null;

//   } catch (error) {
//     console.error('Error:', error);
//     return null;
//   }
// });

//i want to change gmail configuration
const functions = require('firebase-functions');
const admin = require('firebase-admin');
const nodemailer = require('nodemailer');
const cron = require('node-cron');
const { Parser } = require('json2csv');

admin.initializeApp();
const db = admin.database();

// Set up Nodemailer for sending emails
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'devojuhrudhay@gmail.com',    // Your Gmail email
    pass: 'dshllnyxrmuvdoxe'      // Your Gmail password (or app password)
  }
});

// Function to update sensor history every 5 minutes
exports.updateSensorHistory = functions.pubsub.schedule('every 5 minutes').onRun(async (context) => {
  const sensorRef = db.ref('sensors');
  const sensorHistoryRef = db.ref('sensor_history');

  const snapshot = await sensorRef.once('value');
  const sensorData = snapshot.val();
  const timestamp = new Date().toISOString();

  if (sensorData) {
    // Save the current sensor data to sensor_history with the timestamp
    await sensorHistoryRef.child(timestamp.replace(/[:.]/g, '_')).set({
      ...sensorData,
      timestamp: timestamp
    });
    console.log('Sensor data saved to sensor_history ✅');
  }
});

// Function to send emails at 11:59 PM with CSV data
exports.sendSensorDataAtNight = functions.pubsub.schedule('59 23 * * *').onRun(async (context) => {
  const usersRef = db.ref('users');
  const sensorHistoryRef = db.ref('sensor_history');

  const [usersSnap, historySnap] = await Promise.all([
    usersRef.once('value'),
    sensorHistoryRef.once('value')
  ]);

  const users = usersSnap.val();
  const sensorHistory = historySnap.val();

  if (!sensorHistory) {
    console.log('No sensor history to send.');
    return;
  }

  const historyArray = Object.values(sensorHistory);
  const parser = new Parser();
  const csv = parser.parse(historyArray);

  // Send the CSV to all users
  const userList = users ? Object.values(users) : [];

  for (const user of userList) {
    if (user.email) {
      const mailOptions = {
        from: 'your-email@gmail.com',
        to: user.email,
        subject: 'Daily Sensor Data',
        text: 'Attached is the sensor data for today.',
        attachments: [{
          filename: 'sensor_data.csv',
          content: csv
        }]
      };

      await transporter.sendMail(mailOptions);
      console.log(`Email sent to ${user.email}`);
    }
  }

  // After sending emails, delete sensor_history
  await sensorHistoryRef.remove();
  console.log('Sensor history cleared.');
});
