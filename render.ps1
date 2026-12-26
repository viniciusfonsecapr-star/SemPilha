Set-Location $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$b=[Drawing.Bitmap]::new(1080,2160)
$g=[Drawing.Graphics]::FromImage($b)
$g.ScaleTransform(3,3)
$g.SmoothingMode='AntiAlias'
$g.TextRenderingHint='AntiAliasGridFit'
$g.Clear([Drawing.ColorTranslator]::FromHtml('#09090B'))
function New-SolidBrush($color){[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($color))}
$white=New-SolidBrush '#FAFAFA'
$gray=New-SolidBrush '#BCBCC9'
$fmt=[Drawing.StringFormat]::new()
$fmt.LineAlignment='Center'
function Write-Label($label,$size,$x,$y,$brush,$face='Arial'){
$f=[Drawing.Font]::new($face,$size,[Drawing.FontStyle]::Regular,[Drawing.GraphicsUnit]::Pixel)
$g.DrawString($label,$f,$brush,[Drawing.PointF]::new($x,$y),$fmt)
$f.Dispose()
}
Write-Label 'BRISA    /    CONTROLE' 13 22 44 $gray
Write-Label 'Demonstração' 28 20 90 $white
Write-Label 'Simulação local  ·  Toque nas teclas' 16 22 139 $gray
$fmt.Alignment='Center'
$y=163
foreach($line in 'Netflix|Prime Video','YouTube|+ Favorito','▲','◀|OK|▶','▼','Voltar|Início','Vol −|Vol +','Desconectar e voltar'){
$items=$line.Split('|')
$w=324/$items.Length
$x=22
foreach($label in $items){
$p=[Drawing.Drawing2D.GraphicsPath]::new()
$p.AddArc($x,$y,24,24,180,90)
$p.AddArc(($x+$w-32),$y,24,24,270,90)
$p.AddArc(($x+$w-32),($y+28),24,24,0,90)
$p.AddArc($x,($y+28),24,24,90,90)
$p.CloseFigure()
$color=if($label -in 'Netflix','Prime Video','OK'){'#7C3AED'}else{'#18181B'}
$g.FillPath((New-SolidBrush $color),$p)
$g.DrawPath([Drawing.Pen]::new((New-SolidBrush '#37373F'),1),$p)
$face=if($label.Length -eq 1){'Segoe UI Symbol'}else{'Arial'}
Write-Label $label 16 ($x+$w/2-4) ($y+26) $white $face
$x+=$w
}
$y+=60
}
$b.Save("$PWD/BrisaControle.png",[Drawing.Imaging.ImageFormat]::Png)
$g.Dispose();$b.Dispose()
