# Adds Dr. Bose's new PubMed papers to data/publications.js. GitHub runs this every week.
# It only adds lines. It never changes or removes papers that are already listed.
# To keep a paper off the site, put // at the start of its line instead of deleting it.
param([string]$File = "$PSScriptRoot/../data/publications.js")
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$api = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils'
$workplace = 'ACTREC|Advanced Cent(re|er) for Treatment|Tata Memorial'
$query = 'Bose K[Author] AND (ACTREC[Affiliation] OR "Advanced Centre for Treatment"[Affiliation] OR "Tata Memorial"[Affiliation])'

function Get-Xml($url) {
  foreach ($try in 1..3) {
    try {
      $bytes = (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 60).RawContentStream.ToArray()
      $xml = New-Object Xml.XmlDocument
      $xml.XmlResolver = $null
      $xml.LoadXml([Text.Encoding]::UTF8.GetString($bytes).TrimStart([char]0xFEFF))
      return $xml
    } catch { if ($try -eq 3) { throw }; Start-Sleep -Seconds (3 * $try) }
  }
}
function Get-Text($node, $path) { $n = $node.SelectSingleNode($path); if ($n) { ($n.InnerText -replace '\s+', ' ').Trim() } else { '' } }
function Get-Topic($title) {
  if ($title -match 'HtrA|Omi\b') { 'HtrA proteases' }
  elseif ($title -match 'apopto|cell death|cell fate|caspase|FLIP|FADD|Bcl-|\bDED\b|vaccinia-related kinase|VRK') { 'Cell death signalling' }
  elseif ($title -match 'purification|label+ing|database|machine learning|protocol|method') { 'Methods and tools' }
  else { 'Other work' }
}

$path = (Resolve-Path $File).Path
$text = [IO.File]::ReadAllText($path)
$found = Get-Xml "$api/esearch.fcgi?db=pubmed&retmax=500&term=$([uri]::EscapeDataString($query))"
$ids = @($found.SelectNodes('//IdList/Id') | ForEach-Object { $_.InnerText })
if (-not $ids.Count) { throw 'PubMed returned no papers at all, so something is wrong. Nothing was changed.' }
$new = @($ids | Where-Object { $text -notmatch "`"pmid`":\s*`"$_`"" })
"PubMed lists $($ids.Count) papers; $($new.Count) not on the site yet."
if (-not $new.Count) { return }

Start-Sleep -Seconds 1
$xml = Get-Xml "$api/efetch.fcgi?db=pubmed&retmode=xml&id=$($new -join ',')"
$eol = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
$lines = [Collections.Generic.List[string]]($text -split "`r?`n")
$added = 0
foreach ($a in $xml.SelectNodes('//PubmedArticle')) {
  $pmid = Get-Text $a 'MedlineCitation/PMID'
  $title = (Get-Text $a 'MedlineCitation/Article/ArticleTitle').TrimEnd('.')
  $people = @($a.SelectNodes('MedlineCitation/Article/AuthorList/Author'))
  $hers = @($people | Where-Object {
    (Get-Text $_ 'LastName') -eq 'Bose' -and (Get-Text $_ 'ForeName') -match '^K(akoli)?\b' -and
    # Older papers give only the first author's address, so her full name is enough there: the search already checked the address.
    ((Get-Text $_ 'ForeName') -match '^Kakoli\b' -or
     (@($_.SelectNodes('AffiliationInfo/Affiliation') | ForEach-Object { $_.InnerText }) -join ' ') -match $workplace) })
  if (-not $hers.Count) { "Skipped $pmid (Dr. Bose's address not confirmed): $title"; continue }
  $doi = Get-Text $a 'PubmedData/ArticleIdList/ArticleId[@IdType="doi"]'
  if (-not $doi) { "Skipped $pmid (no DOI link): $title"; continue }
  if ($text.ToLower().Contains("`"$($doi.ToLower())`"")) { "Skipped $pmid (DOI already listed): $title"; continue }
  $when = Get-Text $a 'MedlineCitation/Article/Journal/JournalIssue/PubDate'
  if ($when -notmatch '(19|20)\d\d') { "Skipped $pmid (no year): $title"; continue }
  $year = [int]$Matches[0]
  $names = foreach ($p in $people) { $n = Get-Text $p 'CollectiveName'; if ($n) { $n } else { "$(Get-Text $p 'LastName') $(Get-Text $p 'Initials')".Trim() } }
  $entry = [ordered]@{ year = $year; title = $title; authors = $names -join ', '; journal = Get-Text $a 'MedlineCitation/MedlineJournalInfo/MedlineTA'; doi = $doi; pmid = $pmid; topic = Get-Topic $title }
  $line = '  ' + ($entry | ConvertTo-Json -Compress) + ','
  $at = -1
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match '^\s*\{"year":\s*(\d{4})') { $at = $i; if ([int]$Matches[1] -le $year) { break } }
  }
  if ($at -lt 0) { throw 'Could not find the list of papers in the file. Nothing was changed.' }
  $lines.Insert($at, $line)
  $added++
  "Added $year $title"
}
if ($added) { [IO.File]::WriteAllText($path, ($lines -join $eol), (New-Object Text.UTF8Encoding $false)) }
"$added added."