"use client";

import { useEffect } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const messages = {
  si: {
    required: "කරුණාකර මෙම ක්ෂේත්‍රය පුරවන්න.",
    checkbox: "ඉදිරියට යාමට කරුණාකර මෙම කොටුව සලකුණු කරන්න.",
    choose: "කරුණාකර විකල්පයක් තෝරන්න.",
    file: "කරුණාකර ගොනුවක් තෝරන්න.",
    email: "කරුණාකර වලංගු විද්‍යුත් තැපැල් ලිපිනයක් ඇතුළත් කරන්න.",
    url: "කරුණාකර වලංගු වෙබ් ලිපිනයක් ඇතුළත් කරන්න.",
    tooShort: "කරුණාකර අවම වශයෙන් අක්ෂර {n}ක් ඇතුළත් කරන්න.",
    tooLong: "කරුණාකර අක්ෂර {n}කට වඩා ඇතුළත් නොකරන්න.",
    pattern: "කරුණාකර ඉල්ලා ඇති ආකෘතියට ගැළපෙන ලෙස ඇතුළත් කරන්න.",
    min: "අගය {n} හෝ ඊට වැඩි විය යුතුය.",
    max: "අගය {n} හෝ ඊට අඩු විය යුතුය.",
    invalid: "කරුණාකර වලංගු අගයක් ඇතුළත් කරන්න.",
  },
  ta: {
    required: "தயவுசெய்து இந்தப் புலத்தை நிரப்பவும்.",
    checkbox: "தொடர, தயவுசெய்து இந்தப் பெட்டியைத் தேர்வு செய்யவும்.",
    choose: "தயவுசெய்து ஒரு விருப்பத்தைத் தேர்ந்தெடுக்கவும்.",
    file: "தயவுசெய்து ஒரு கோப்பைத் தேர்ந்தெடுக்கவும்.",
    email: "தயவுசெய்து சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.",
    url: "தயவுசெய்து சரியான இணைய முகவரியை உள்ளிடவும்.",
    tooShort: "தயவுசெய்து குறைந்தது {n} எழுத்துகளை உள்ளிடவும்.",
    tooLong: "தயவுசெய்து {n} எழுத்துகளுக்கு மேல் உள்ளிட வேண்டாம்.",
    pattern: "தயவுசெய்து கோரப்பட்ட வடிவத்தில் உள்ளிடவும்.",
    min: "மதிப்பு {n} அல்லது அதற்கு மேல் இருக்க வேண்டும்.",
    max: "மதிப்பு {n} அல்லது அதற்குக் குறைவாக இருக்க வேண்டும்.",
    invalid: "தயவுசெய்து சரியான மதிப்பை உள்ளிடவும்.",
  },
};

function messageFor(field: Field, t: (typeof messages)["si"]) {
  const v = field.validity;
  const attr = (name: string) => field.getAttribute(name) ?? "";

  if (v.valueMissing) {
    if (field.type === "checkbox") return t.checkbox;
    if (field.type === "radio" || field instanceof HTMLSelectElement) return t.choose;
    if (field.type === "file") return t.file;
    return t.required;
  }
  if (v.typeMismatch) return field.type === "email" ? t.email : field.type === "url" ? t.url : t.invalid;
  if (v.tooShort) return t.tooShort.replace("{n}", attr("minlength"));
  if (v.tooLong) return t.tooLong.replace("{n}", attr("maxlength"));
  if (v.patternMismatch) return t.pattern;
  if (v.rangeUnderflow) return t.min.replace("{n}", attr("min"));
  if (v.rangeOverflow) return t.max.replace("{n}", attr("max"));
  return t.invalid;
}

export default function FormValidationMessages() {
  useEffect(() => {
    // Fields whose message we set, so other custom messages are left alone
    const ours = new WeakSet<Field>();

    const clear = (field: Field) => {
      if (!ours.has(field)) return;
      field.setCustomValidity("");
      ours.delete(field);
    };

    const onInvalid = (event: Event) => {
      const field = event.target as Field;
      clear(field);
      if (field.validity.valid || field.validity.customError) return;

      const lang = document.documentElement.lang;
      if (lang !== "si" && lang !== "ta") return; // English: browser default

      field.setCustomValidity(messageFor(field, messages[lang]));
      ours.add(field);
    };

    const onEdit = (event: Event) => {
      const field = event.target as Field;
      if (field instanceof HTMLInputElement && field.type === "radio") {
        // Clear the whole radio group
        document
          .querySelectorAll<HTMLInputElement>('input[type="radio"]')
          .forEach((radio) => radio.name === field.name && clear(radio));
      } else {
        clear(field);
      }
    };

    // "invalid" does not bubble, so listen in the capture phase
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);

    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
    };
  }, []);

  return null;
}