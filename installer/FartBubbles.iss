[Setup]
AppId=FartBubbles
AppName=Fart Bubbles
AppPublisher=SONG Labs
AppPublisherURL=https://github.com/fullstackjefsong/fart-bubbles
AppVersion={#AppVersion}
VersionInfoVersion={#AppVersion}
VersionInfoDescription=Fart Bubbles Setup
PrivilegesRequired=lowest
DefaultDirName={autopf}\Fart Bubbles
DisableProgramGroupPage=yes
WizardStyle=modern
SetupIconFile=..\release\FartBubbles.ico
UninstallDisplayIcon={app}\FartBubbles.exe
OutputDir=..\release
OutputBaseFilename=FartBubbles-Setup
Compression=lzma2/max
SolidCompression=yes
AppMutex=Local\FartBubbles-Play

[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"

[Files]
Source: "..\release\FartBubbles.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\release\offline\index.html"; DestDir: "{app}\web"; Flags: ignoreversion
Source: "..\release\offline\bubble.svg"; DestDir: "{app}\web"; Flags: ignoreversion
Source: "..\node_modules\phaser\LICENSE.md"; DestDir: "{app}\licenses"; DestName: "Phaser.txt"; Flags: ignoreversion
Source: "..\node_modules\eventemitter3\LICENSE"; DestDir: "{app}\licenses"; DestName: "EventEmitter3.txt"; Flags: ignoreversion

[InstallDelete]
Type: filesandordirs; Name: "{app}\web"

[Icons]
Name: "{userprograms}\Fart Bubbles"; Filename: "{app}\FartBubbles.exe"; Comment: "Play Fart Bubbles"
Name: "{userdesktop}\Fart Bubbles"; Filename: "{app}\FartBubbles.exe"; Comment: "Play Fart Bubbles"; Tasks: desktopicon

[Run]
Filename: "{app}\FartBubbles.exe"; Description: "Play Fart Bubbles"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{localappdata}\FartBubbles\AppProfile"
Type: dirifempty; Name: "{localappdata}\FartBubbles"
