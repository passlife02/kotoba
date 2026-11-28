import fs from "node:fs";

const xml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#D9648A</color>
</resources>
`;
fs.writeFileSync("android/app/src/main/res/values/ic_launcher_background.xml", xml, "utf8");

const gradlePath = "android/app/build.gradle";
let gradle = fs.readFileSync(gradlePath, "utf8");
gradle = gradle.replace(/versionName "1\.0"/, 'versionName "0.1.0"');
fs.writeFileSync(gradlePath, gradle, "utf8");

console.log(
  gradle
    .split("\n")
    .filter((line) => line.includes("versionCode") || line.includes("versionName"))
    .map((line) => line.trim())
    .join("\n"),
);
