param(
    [Parameter(Mandatory = $true)]
    [string]$SourceDir,

    [Parameter(Mandatory = $true)]
    [string]$OutputDir
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$script:WordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

function New-NamespaceManager {
    param([System.Xml.XmlDocument]$Document)

    $manager = New-Object System.Xml.XmlNamespaceManager($Document.NameTable)
    $manager.AddNamespace('w', $script:WordNamespace)
    return ,$manager
}

function Get-NodeText {
    param(
        [System.Xml.XmlNode]$Node,
        [System.Xml.XmlNamespaceManager]$NamespaceManager
    )

    $parts = New-Object System.Collections.Generic.List[string]
    $textNodes = $Node.SelectNodes('.//w:t | .//w:tab | .//w:br | .//w:cr | .//w:noBreakHyphen', $NamespaceManager)
    foreach ($textNode in $textNodes) {
        switch ($textNode.LocalName) {
            't' { $parts.Add($textNode.InnerText) }
            'tab' { $parts.Add("`t") }
            'br' { $parts.Add("`n") }
            'cr' { $parts.Add("`n") }
            'noBreakHyphen' { $parts.Add('-') }
        }
    }

    return ($parts -join '')
}

function Convert-Paragraph {
    param(
        [System.Xml.XmlNode]$Paragraph,
        [System.Xml.XmlNamespaceManager]$NamespaceManager
    )

    $text = (Get-NodeText -Node $Paragraph -NamespaceManager $NamespaceManager).Trim()
    if ([string]::IsNullOrWhiteSpace($text)) {
        return $null
    }

    $styleNode = $Paragraph.SelectSingleNode('./w:pPr/w:pStyle', $NamespaceManager)
    $style = if ($null -ne $styleNode) { $styleNode.GetAttribute('val', $script:WordNamespace) } else { '' }
    $normalizedStyle = ($style -replace '[^A-Za-z0-9]', '').ToLowerInvariant()

    if ($normalizedStyle -eq 'title') {
        return "# $text"
    }

    if ($normalizedStyle -match '^heading([1-6])$') {
        $level = [int]$Matches[1]
        return (('#' * $level) + " $text")
    }

    $isListItem = $null -ne $Paragraph.SelectSingleNode('./w:pPr/w:numPr', $NamespaceManager)
    if ($isListItem) {
        return "- $text"
    }

    return $text
}

function Escape-TableCell {
    param([string]$Text)

    $value = $Text -replace '\|', '\|'
    $value = $value -replace "`r?`n", '<br>'
    $value = $value -replace "`t", ' '
    return $value.Trim()
}

function Convert-Table {
    param(
        [System.Xml.XmlNode]$Table,
        [System.Xml.XmlNamespaceManager]$NamespaceManager
    )

    $rows = New-Object System.Collections.Generic.List[object]
    foreach ($rowNode in $Table.SelectNodes('./w:tr', $NamespaceManager)) {
        $cells = New-Object System.Collections.Generic.List[string]
        foreach ($cellNode in $rowNode.SelectNodes('./w:tc', $NamespaceManager)) {
            $paragraphTexts = New-Object System.Collections.Generic.List[string]
            foreach ($paragraphNode in $cellNode.SelectNodes('.//w:p', $NamespaceManager)) {
                $paragraphText = (Get-NodeText -Node $paragraphNode -NamespaceManager $NamespaceManager).Trim()
                if (-not [string]::IsNullOrWhiteSpace($paragraphText)) {
                    $paragraphTexts.Add($paragraphText)
                }
            }
            $cells.Add((Escape-TableCell -Text ($paragraphTexts -join '<br>')))
        }
        $rows.Add($cells.ToArray())
    }

    if ($rows.Count -eq 0) {
        return $null
    }

    $columnCount = ($rows | ForEach-Object { $_.Count } | Measure-Object -Maximum).Maximum
    $lines = New-Object System.Collections.Generic.List[string]
    for ($rowIndex = 0; $rowIndex -lt $rows.Count; $rowIndex++) {
        $padded = New-Object System.Collections.Generic.List[string]
        for ($columnIndex = 0; $columnIndex -lt $columnCount; $columnIndex++) {
            if ($columnIndex -lt $rows[$rowIndex].Count) {
                $padded.Add($rows[$rowIndex][$columnIndex])
            }
            else {
                $padded.Add('')
            }
        }
        $lines.Add('| ' + ($padded -join ' | ') + ' |')
        if ($rowIndex -eq 0) {
            $lines.Add('| ' + ((1..$columnCount | ForEach-Object { '---' }) -join ' | ') + ' |')
        }
    }

    return ($lines -join "`n")
}

New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

foreach ($documentPath in Get-ChildItem -LiteralPath $SourceDir -Filter '*.docx' -File | Sort-Object Name) {
    $archive = [System.IO.Compression.ZipFile]::OpenRead($documentPath.FullName)
    try {
        $documentEntry = $archive.GetEntry('word/document.xml')
        if ($null -eq $documentEntry) {
            throw "word/document.xml is missing from $($documentPath.FullName)"
        }

        $stream = $documentEntry.Open()
        $reader = New-Object System.IO.StreamReader($stream)
        try {
            $xmlText = $reader.ReadToEnd()
        }
        finally {
            $reader.Dispose()
            $stream.Dispose()
        }

        $xmlDocument = New-Object System.Xml.XmlDocument
        $xmlDocument.PreserveWhitespace = $false
        $xmlDocument.LoadXml($xmlText)
        $namespaceManager = New-NamespaceManager -Document $xmlDocument
        $body = $xmlDocument.SelectSingleNode('//w:body', $namespaceManager)

        $outputBlocks = New-Object System.Collections.Generic.List[string]
        $outputBlocks.Add("<!-- Local extraction from $($documentPath.Name) -->")

        foreach ($block in $body.ChildNodes) {
            if ($block.NamespaceURI -ne $script:WordNamespace) {
                continue
            }

            switch ($block.LocalName) {
                'p' {
                    $paragraph = Convert-Paragraph -Paragraph $block -NamespaceManager $namespaceManager
                    if (-not [string]::IsNullOrWhiteSpace($paragraph)) {
                        $outputBlocks.Add($paragraph)
                    }
                }
                'tbl' {
                    $table = Convert-Table -Table $block -NamespaceManager $namespaceManager
                    if (-not [string]::IsNullOrWhiteSpace($table)) {
                        $outputBlocks.Add($table)
                    }
                }
                'sdt' {
                    foreach ($nestedBlock in $block.SelectNodes('./w:sdtContent/w:p | ./w:sdtContent/w:tbl', $namespaceManager)) {
                        if ($nestedBlock.LocalName -eq 'p') {
                            $paragraph = Convert-Paragraph -Paragraph $nestedBlock -NamespaceManager $namespaceManager
                            if (-not [string]::IsNullOrWhiteSpace($paragraph)) {
                                $outputBlocks.Add($paragraph)
                            }
                        }
                        elseif ($nestedBlock.LocalName -eq 'tbl') {
                            $table = Convert-Table -Table $nestedBlock -NamespaceManager $namespaceManager
                            if (-not [string]::IsNullOrWhiteSpace($table)) {
                                $outputBlocks.Add($table)
                            }
                        }
                    }
                }
            }
        }

        $outputPath = Join-Path $OutputDir ($documentPath.BaseName + '.md')
        [System.IO.File]::WriteAllText($outputPath, (($outputBlocks -join "`n`n") + "`n"), $utf8NoBom)
        Write-Output ("EXTRACTED`t" + $documentPath.Name + "`t" + $outputPath)
    }
    finally {
        $archive.Dispose()
    }
}
