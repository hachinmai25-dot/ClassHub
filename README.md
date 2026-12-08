# ClassHub

A modern, role-based Google Classroom clone built with **React**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, and **Firebase** (Auth, Firestore, Storage).

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example` and add your Firebase Web App credentials:
   ```bash
   cp .env.example .env
   ```

3. Enable **Email/Password** authentication, **Cloud Firestore**, and **Firebase Storage** in your Firebase Console.

4. Deploy the security rules (`firestore.rules` and `storage.rules`) via Firebase CLI:
   ```bash
   firebase deploy --only firestore:rules,storage
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```
