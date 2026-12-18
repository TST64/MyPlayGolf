# Lädt die Geodaten für den Golfplatz Bremer Schweiz (Schwanewede/Wollah) von OpenGeoData.NI (LGLN):
#   DGM1  Geländemodell, Boden ohne Bäume und Gebäude, 1 m Raster, Stand 2025
#   DOM1  Oberflächenmodell, mit Bäumen und Gebäuden, 1 m Raster, Stand 2025
#   DOP20 Luftbild in Farbe, 20 cm je Pixel, Stand März 2026
# Je 6 Kacheln à 1 x 1 km (UTM 32, EPSG:25832): Ost 472-473 km, Nord 5894-5896 km.
# Sie decken den ganzen Platz ab, auch den Teil auf Bremer Gebiet. Zusammen etwa 80 MB.
# Lizenz: Datenlizenz Deutschland – Namensnennung – Version 2.0, Quelle: LGLN.
#
# Aufruf im Projektordner:  powershell -ExecutionPolicy Bypass -File tools\geodaten-bremer-schweiz.ps1
# Ziel: geodaten\bremer-schweiz\ (steht in .gitignore, wird nicht committet)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # beschleunigt Invoke-WebRequest in Windows PowerShell 5.1
$ziel = Join-Path $PSScriptRoot '..\geodaten\bremer-schweiz'
New-Item -ItemType Directory -Force $ziel | Out-Null

$kacheln = '472_5894','472_5895','472_5896','473_5894','473_5895','473_5896'
$dateien = @()
foreach ($k in $kacheln) {
  $id = '32' + $k.Replace('_','')
  $dateien += "https://dgm1.s3.eu-de.cloud-object-storage.appdomain.cloud/L2501/Vollkacheln/dgm1_32_${k}_1_ni_2025.tif"
  $dateien += "https://dom1.s3.eu-de.cloud-object-storage.appdomain.cloud/L2501/Vollkacheln/dom1_32_${k}_1_ni_2025.tif"
  $dateien += "https://dop20-rgb.s3.eu-de.cloud-object-storage.appdomain.cloud/$id/2026-03-04/dop20rgb_32_${k}_1_ni_2026-03-04.tif"
}

$i = 0
foreach ($url in $dateien) {
  $i++
  $name = Split-Path $url -Leaf
  $datei = Join-Path $ziel $name
  if (Test-Path $datei) { Write-Host "[$i/$($dateien.Count)] $name schon da"; continue }
  Write-Host "[$i/$($dateien.Count)] $name"
  Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $datei
}
Write-Host "Fertig: $((Get-ChildItem $ziel -Filter *.tif).Count) Dateien in $((Resolve-Path $ziel).Path)"
