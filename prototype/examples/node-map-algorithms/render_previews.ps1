param([string]$Directory = $PSScriptRoot)

Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

function GetAttr($element, $name, $fallback) {
  $attribute = $element.Attributes[$name]
  if ($null -eq $attribute) { return $fallback }
  return $attribute.Value
}

function GetOpacity($element, $name) {
  $value = GetAttr $element $name '1'
  try { return [double]::Parse($value, [Globalization.CultureInfo]::InvariantCulture) }
  catch { return 1.0 }
}

function GetColor($hex, $alpha) {
  if (!$hex -or $hex -eq 'none' -or $hex.StartsWith('url(')) { return $null }
  $color = [System.Drawing.ColorTranslator]::FromHtml($hex)
  $a = [int][Math]::Max(0, [Math]::Min(255, 255 * $alpha))
  return [System.Drawing.Color]::FromArgb($a, $color.R, $color.G, $color.B)
}

Get-ChildItem -LiteralPath $Directory -Filter '*.svg' | ForEach-Object {
  $svgPath = $_.FullName
  $document = New-Object System.Xml.XmlDocument
  $document.Load($svgPath)
  $bitmap = New-Object System.Drawing.Bitmap(2000, 1520)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $graphics.ScaleTransform(2, 2)

  foreach ($element in $document.DocumentElement.ChildNodes) {
    if ($element.NodeType -ne [System.Xml.XmlNodeType]::Element) { continue }
    $tag = $element.LocalName

    if ($tag -eq 'defs') { continue }
    if ($tag -eq 'rect') {
      $fill = GetColor (GetAttr $element 'fill' '#131a21') (GetOpacity $element 'opacity')
      if ($fill) {
        $brush = [System.Drawing.SolidBrush]::new($fill)
        $graphics.FillRectangle($brush, 0, 0, 1000, 760)
        $brush.Dispose()
      }
      continue
    }
    if ($tag -eq 'ellipse' -or $tag -eq 'circle') {
      $cx = [double](GetAttr $element 'cx' '0')
      $cy = [double](GetAttr $element 'cy' '0')
      if ($tag -eq 'circle') {
        $rx = [double](GetAttr $element 'r' '0')
        $ry = $rx
      } else {
        $rx = [double](GetAttr $element 'rx' '0')
        $ry = [double](GetAttr $element 'ry' '0')
      }
      $fill = GetColor (GetAttr $element 'fill' 'none') ((GetOpacity $element 'fill-opacity') * (GetOpacity $element 'opacity'))
      if ($fill) {
        $brush = [System.Drawing.SolidBrush]::new($fill)
        $graphics.FillEllipse($brush, [single]($cx - $rx), [single]($cy - $ry), [single](2 * $rx), [single](2 * $ry))
        $brush.Dispose()
      }
      $stroke = GetColor (GetAttr $element 'stroke' 'none') ((GetOpacity $element 'stroke-opacity') * (GetOpacity $element 'opacity'))
      if ($stroke) {
        $pen = [System.Drawing.Pen]::new($stroke, [single](GetAttr $element 'stroke-width' '1'))
        if ((GetAttr $element 'stroke-dasharray' '') -ne '') { $pen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash }
        $graphics.DrawEllipse($pen, [single]($cx - $rx), [single]($cy - $ry), [single](2 * $rx), [single](2 * $ry))
        $pen.Dispose()
      }
      continue
    }
    if ($tag -eq 'path') {
      $stroke = GetColor (GetAttr $element 'stroke' 'none') ((GetOpacity $element 'stroke-opacity') * (GetOpacity $element 'opacity'))
      if (!$stroke) { continue }
      $pen = [System.Drawing.Pen]::new($stroke, [single](GetAttr $element 'stroke-width' '1'))
      $pathData = GetAttr $element 'd' ''
      if ($pathData -match '^M\s*([\d.\-]+)[, ]+([\d.\-]+)\s*L\s*([\d.\-]+)[, ]+([\d.\-]+)') {
        $graphics.DrawLine($pen, [single]$Matches[1], [single]$Matches[2], [single]$Matches[3], [single]$Matches[4])
      } elseif ($pathData -match '^M\s*([\d.\-]+)[, ]+([\d.\-]+)\s*H\s*([\d.\-]+)') {
        $graphics.DrawLine($pen, [single]$Matches[1], [single]$Matches[2], [single]$Matches[3], [single]$Matches[2])
      }
      $pen.Dispose()
      continue
    }
    if ($tag -eq 'text') {
      $fill = GetColor (GetAttr $element 'fill' '#ffffff') (GetOpacity $element 'opacity')
      if (!$fill) { continue }
      $size = [single](GetAttr $element 'font-size' '12')
      $weight = GetAttr $element 'font-weight' '400'
      $style = if ($weight -in @('600', '650', '700', 'bold')) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
      $font = [System.Drawing.Font]::new('Microsoft YaHei UI', $size, $style, [System.Drawing.GraphicsUnit]::Pixel)
      $text = $element.InnerText
      $x = [single](GetAttr $element 'x' '0')
      $y = [single](GetAttr $element 'y' '0')
      $measure = $graphics.MeasureString($text, $font)
      $anchor = GetAttr $element 'text-anchor' 'start'
      if ($anchor -eq 'middle') { $x -= $measure.Width / 2 }
      elseif ($anchor -eq 'end') { $x -= $measure.Width }
      $brush = [System.Drawing.SolidBrush]::new($fill)
      $graphics.DrawString($text, $font, $brush, $x, [single]($y - $size * .82))
      $brush.Dispose()
      $font.Dispose()
    }
  }

  $pngPath = [IO.Path]::ChangeExtension($svgPath, '.png')
  $bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
  Write-Output $pngPath
}
