# Online Voting System

A simple website for running a **Class Representative Election** (a college project, not for public or government elections).

- **Voters** register with their name, email, password, roll number, department, section and semester, and wait for an admin to approve them. Approved voters can view candidates, cast one vote per active election, and follow provisional live results, then the final results once they are declared.
- **Admins** approve or reject voters, run elections through Draft → Active → Closed → Declared, manage candidates and their photos, and view vote counts.

Everyone logs in with **email and password** (passwords are stored only as secure hashes). Voters create their account on the Register page. Admin accounts are created by a setup script, never through the app.

This app records which voter cast which vote so it can enforce one vote per voter. It is not an anonymous ballot system. Individual choices are never shown to admins.

A standalone Express + MySQL + vanilla JS version for course submission lives in `/exports/express-voting-system`.
