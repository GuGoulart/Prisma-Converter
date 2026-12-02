# Prisma Converter Privacy Policy

[Português](PRIVACIDADE.md) · **English**

Last updated: December 2, 2026

## Summary

- Prisma **does not collect personal data**. There are no accounts, sign-ups, tracking cookies, analytics or ads.
- **Your files never leave your device.** Every conversion runs in your browser, on your computer or on your phone.
- Whatever is stored (preferences and, if you want, your history) stays **only on your device**, and you can delete it at any time.
- Some features download components from external services. Those services see technical connection data, such as your IP address, but **never your file**. The only exception is an option in the Windows app that is off by default and that you must turn on yourself (see [section 4](#4-third-party-services)).

## 1. Who is responsible

Prisma Converter is a personal, open-source project maintained by **Gustavo Goulart Bretas** ([GitHub](https://github.com/GuGoulart) · [LinkedIn](https://www.linkedin.com/in/gugoulart)). There is no company, processing server or database behind the app.

## 2. What data Prisma collects

None. Prisma sends us no information about you or about what you do in the app: no name, no e-mail, no files, no usage statistics. Since we store nothing, we have nothing to sell, share or leak.

## 3. What is stored on your device

| What | Where | For how long |
|---|---|---|
| Preferences: theme, language and history rule | Browser or app local storage (`localStorage`) | Until you clear the site data or uninstall the app |
| History of converted files | Browser and Android: local browser database (IndexedDB). Windows: `%LOCALAPPDATA%\Prisma` folder | You choose under **History**: *when the app closes* (default), *after 1 hour*, *after 24 hours* or *never* |

These files are **not encrypted**: anyone using your unlocked device can open them. The app shows this warning on the History screen. To delete everything right away, use **History → Delete all**, clear the site data in your browser or uninstall the app. On Android the app is also excluded from Google's automatic backup, so your history never goes to the cloud.

## 4. Third-party services

Some features need to download components or talk to other services. In every case the service receives the technical data that comes with any internet connection: IP address, browser type and time. **None of them receives your files**, with one exception, explained in the table.

| Service | When it is used | What it receives |
|---|---|---|
| **Cloudflare** (website hosting) | When you open the website | Technical connection data. We have not enabled access logs or analytics on the hosting |
| **jsDelivr** (CDN) | On the website and the Android app, the first time you use the video, audio and some PDF tools, to download FFmpeg, the PDF reader and the AI engine. Each download is checked against a SHA-256 hash before it runs | Technical connection data |
| **Hugging Face** | The first time you use **Transcribe audio**, to download the AI model (Whisper). On Windows, only if the model was not bundled with the installer | Technical connection data |
| **Google Speech** (Windows app only) | **Only** if you tick *"If the local AI fails, send the audio to Google to transcribe"* and the local AI fails. This option is off by default | **The audio is sent to Google** in that case, under [Google's privacy policy](https://policies.google.com/privacy) |
| **Video websites** (Windows app only) | When you use **Download from link**, the app connects to the website of the link you entered | Technical connection data and the requested link |
| **GitHub** | When you download the installers or the APK | Technical connection data |

## 5. Data protection laws (LGPD / GDPR)

Prisma was built following the principles of Brazil's General Data Protection Law (LGPD, art. 6), which match the GDPR's:

- **Data minimisation:** the app collects no personal data; processing is local.
- **Purpose limitation:** your file is used only for the conversion you asked for.
- **Transparency:** this document and the open source code show exactly what the app does.
- **Security:** protections against malicious files, security headers and automated tests. See the [security documentation](SEGURANCA.md) (in Portuguese).

**Your rights:** since we store no data about you, there is nothing to access, correct, port or delete on our side. Local data stays under your control, as described in section 3. For any question or request, contact the maintainer through a [GitHub issue](https://github.com/GuGoulart/Prisma-Converter/issues) or [LinkedIn](https://www.linkedin.com/in/gugoulart).

## 6. Children

Prisma collects no data from anyone, of any age.

## 7. Changes to this policy

Any change is published in this file, and the full version history is on [GitHub](https://github.com/GuGoulart/Prisma-Converter/commits/main/docs/PRIVACY.md).

---

*This document describes how Prisma works technically and is not legal advice.*
