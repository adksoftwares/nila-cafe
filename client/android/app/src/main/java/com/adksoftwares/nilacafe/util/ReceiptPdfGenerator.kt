package com.adksoftwares.nilacafe.util

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.adksoftwares.nilacafe.ui.PosSale
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class ReceiptPaperSize(
    val widthPoints: Int,
    val printableWidth: Int,
    val label: String
) {
    ROLL_80MM(226, 206, "80mm Thermal Roll"),
    ROLL_58MM(164, 148, "58mm Thermal Roll")
}

object ReceiptPdfGenerator {

    fun generateReceiptPdf(
        context: Context,
        sale: PosSale,
        shopName: String,
        shopAddress: String,
        shopPhone: String,
        paperSize: ReceiptPaperSize = ReceiptPaperSize.ROLL_80MM
    ): File {
        val pageWidth = paperSize.widthPoints
        val leftMargin = if (paperSize == ReceiptPaperSize.ROLL_80MM) 10f else 8f
        val rightMargin = pageWidth - leftMargin
        val centerX = pageWidth / 2f
        val is80mm = paperSize == ReceiptPaperSize.ROLL_80MM

        // Calculate dynamic height
        var estimatedHeight = 0
        estimatedHeight += if (is80mm) 90 else 80 // Header
        estimatedHeight += 75 // Meta
        estimatedHeight += 20 // Table header
        for (item in sale.items) {
            estimatedHeight += 28 // Name + (Qty x Price = Total)
            val nameLength = item.name.length
            val maxChars = if (is80mm) 28 else 20
            if (nameLength > maxChars) estimatedHeight += 12
        }
        estimatedHeight += 80 // Totals & Balance
        estimatedHeight += 65 // Footer
        estimatedHeight += 30 // Bottom feed space for thermal cutter
        val pageHeight = maxOf(400, estimatedHeight)

        val document = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, 1).create()
        val page = document.startPage(pageInfo)
        val canvas: Canvas = page.canvas

        // Paints
        val textPaint = Paint().apply {
            color = Color.BLACK
            textSize = if (is80mm) 7.5f else 6.5f
            isAntiAlias = true
        }

        val boldPaint = Paint().apply {
            color = Color.BLACK
            textSize = if (is80mm) 8f else 7f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            isAntiAlias = true
        }

        val headerPaint = Paint().apply {
            color = Color.BLACK
            textSize = if (is80mm) 11.5f else 9.5f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
            isAntiAlias = true
        }

        val centerPaint = Paint().apply {
            color = Color.DKGRAY
            textSize = if (is80mm) 7f else 6f
            textAlign = Paint.Align.CENTER
            isAntiAlias = true
        }

        val linePaint = Paint().apply {
            color = Color.BLACK
            strokeWidth = 0.8f
            style = Paint.Style.STROKE
        }

        var y = if (is80mm) 26f else 22f

        // 1. Shop Header
        canvas.drawText(shopName.uppercase(), centerX, y, headerPaint)
        y += if (is80mm) 14f else 12f

        canvas.drawText(shopAddress, centerX, y, centerPaint)
        y += if (is80mm) 11f else 10f

        canvas.drawText("Tel: $shopPhone", centerX, y, centerPaint)
        y += if (is80mm) 12f else 10f

        // Divider
        canvas.drawLine(leftMargin, y, rightMargin, y, linePaint)
        y += if (is80mm) 14f else 12f

        // 2. Receipt Details
        boldPaint.textSize = if (is80mm) 8.5f else 7.5f
        boldPaint.textAlign = Paint.Align.CENTER
        canvas.drawText("TAX INVOICE / RECEIPT", centerX, y, boldPaint)
        boldPaint.textAlign = Paint.Align.LEFT
        y += if (is80mm) 14f else 12f

        val dateFormat = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault())
        val dateStr = if (sale.timestamp > 0) dateFormat.format(Date(sale.timestamp)) else sale.dateStr

        textPaint.textSize = if (is80mm) 7.5f else 6.5f
        drawKeyValue(canvas, "Invoice:", sale.billNumber, leftMargin, rightMargin, y, textPaint, boldPaint)
        y += 12f
        drawKeyValue(canvas, "Date:", dateStr, leftMargin, rightMargin, y, textPaint, textPaint)
        y += 12f
        drawKeyValue(canvas, "Order Type:", sale.orderType.uppercase(), leftMargin, rightMargin, y, textPaint, textPaint)
        y += 12f
        drawKeyValue(canvas, "Payment:", sale.paymentMethod.uppercase(), leftMargin, rightMargin, y, textPaint, boldPaint)
        y += 14f

        // Divider
        canvas.drawLine(leftMargin, y, rightMargin, y, linePaint)
        y += 12f

        // 3. Table Header
        boldPaint.textSize = if (is80mm) 7.5f else 6.5f
        canvas.drawText("ITEM", leftMargin, y, boldPaint)
        drawRightAlignedText(canvas, "TOTAL", rightMargin, y, boldPaint)
        y += 6f
        canvas.drawLine(leftMargin, y, rightMargin, y, linePaint)
        y += 12f

        // 4. Items List
        for (item in sale.items) {
            val fullTitle = item.name

            // Line 1: Product Name
            boldPaint.textSize = if (is80mm) 8f else 7f
            val maxChars = if (is80mm) 30 else 22
            if (fullTitle.length > maxChars) {
                val line1 = fullTitle.take(maxChars)
                val line2 = fullTitle.substring(maxChars)
                canvas.drawText(line1, leftMargin, y, boldPaint)
                y += 11f
                canvas.drawText(line2, leftMargin, y, boldPaint)
            } else {
                canvas.drawText(fullTitle, leftMargin, y, boldPaint)
            }
            y += 12f

            // Line 2: Qty x UnitPrice on Left, LineTotal on Right
            textPaint.textSize = if (is80mm) 7.5f else 6.5f
            val qtyPriceStr = "  ${item.quantity} x ${String.format(Locale.US, "%.2f", item.unitPrice)}"
            canvas.drawText(qtyPriceStr, leftMargin, y, textPaint)

            boldPaint.textSize = if (is80mm) 8f else 7f
            val totalStr = String.format(Locale.US, "%.2f", item.lineTotal)
            drawRightAlignedText(canvas, totalStr, rightMargin, y, boldPaint)
            y += 14f
        }

        // Divider
        canvas.drawLine(leftMargin, y, rightMargin, y, linePaint)
        y += 14f

        // 5. Totals
        textPaint.textSize = if (is80mm) 8f else 7f
        boldPaint.textSize = if (is80mm) 8f else 7f

        drawKeyValue(canvas, "Subtotal:", String.format(Locale.US, "Rs %.2f", sale.subtotal), leftMargin, rightMargin, y, textPaint, textPaint)
        y += 14f

        if (sale.discount > 0) {
            drawKeyValue(canvas, "Total Discount:", String.format(Locale.US, "-Rs %.2f", sale.discount), leftMargin, rightMargin, y, textPaint, textPaint)
            y += 14f
        }

        boldPaint.textSize = if (is80mm) 9.5f else 8f
        drawKeyValue(canvas, "GRAND TOTAL:", String.format(Locale.US, "Rs %.2f", sale.total), leftMargin, rightMargin, y, boldPaint, boldPaint)
        boldPaint.textSize = if (is80mm) 8f else 7f
        y += 16f

        drawKeyValue(canvas, "Payment Method:", sale.paymentMethod.uppercase(), leftMargin, rightMargin, y, textPaint, textPaint)
        y += 14f

        drawKeyValue(canvas, "Amount Received:", String.format(Locale.US, "Rs %.2f", sale.amountReceived), leftMargin, rightMargin, y, textPaint, textPaint)
        y += 14f

        drawKeyValue(canvas, "Change Due:", String.format(Locale.US, "Rs %.2f", sale.changeDue), leftMargin, rightMargin, y, boldPaint, boldPaint)
        y += 16f

        // Divider
        canvas.drawLine(leftMargin, y, rightMargin, y, linePaint)
        y += 16f

        // 6. Footer
        centerPaint.textSize = if (is80mm) 7.5f else 6.5f
        canvas.drawText("Thank you for visiting $shopName!", centerX, y, centerPaint)
        y += 13f

        boldPaint.textSize = if (is80mm) 7.5f else 6.5f
        boldPaint.textAlign = Paint.Align.CENTER
        canvas.drawText("System by ADK Software Solutions", centerX, y, boldPaint)
        boldPaint.textAlign = Paint.Align.LEFT
        y += 11f

        centerPaint.textSize = if (is80mm) 6.5f else 5.5f
        canvas.drawText("adksoftwares.com | +94 72 344 0137", centerX, y, centerPaint)

        document.finishPage(page)

        // Save PDF file in external documents
        val docDir = context.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS) ?: context.filesDir
        if (!docDir.exists()) docDir.mkdirs()

        val safeBillNumber = sale.billNumber.replace("[^a-zA-Z0-9_-]".toRegex(), "_")
        val displayName = "Receipt_${safeBillNumber}.pdf"
        val pdfFile = File(docDir, displayName)

        val outputStream = FileOutputStream(pdfFile)
        document.writeTo(outputStream)
        outputStream.flush()
        outputStream.close()
        document.close()

        // Also save directly to Public Downloads via MediaStore (Downloads root)
        try {
            saveToPublicDownloads(context, pdfFile, displayName, "application/pdf")
        } catch (_: Exception) {
            // Non-critical fallback
        }

        return pdfFile
    }

    private fun drawKeyValue(
        canvas: Canvas,
        label: String,
        value: String,
        leftX: Float,
        rightX: Float,
        y: Float,
        labelPaint: Paint,
        valuePaint: Paint
    ) {
        canvas.drawText(label, leftX, y, labelPaint)
        drawRightAlignedText(canvas, value, rightX, y, valuePaint)
    }

    private fun drawRightAlignedText(canvas: Canvas, text: String, rightX: Float, y: Float, paint: Paint) {
        val width = paint.measureText(text)
        canvas.drawText(text, rightX - width, y, paint)
    }

    fun saveToPublicDownloads(
        context: Context,
        sourceFile: File,
        displayName: String,
        mimeType: String = "application/pdf"
    ): Uri? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val contentValues = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, displayName)
                    put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                    put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, contentValues)
                if (uri != null) {
                    resolver.openOutputStream(uri)?.use { out ->
                        sourceFile.inputStream().use { input ->
                            input.copyTo(out)
                        }
                    }
                    contentValues.clear()
                    contentValues.put(MediaStore.MediaColumns.IS_PENDING, 0)
                    resolver.update(uri, contentValues, null, null)
                }
                uri
            } else {
                val publicDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (publicDir.exists() || publicDir.mkdirs()) {
                    val targetFile = File(publicDir, displayName)
                    sourceFile.copyTo(targetFile, overwrite = true)
                    android.media.MediaScannerConnection.scanFile(
                        context,
                        arrayOf(targetFile.absolutePath),
                        arrayOf(mimeType),
                        null
                    )
                    Uri.fromFile(targetFile)
                } else null
            }
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    fun saveTextToPublicDownloads(
        context: Context,
        textContent: String,
        displayName: String
    ): Uri? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val contentValues = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, displayName)
                    put(MediaStore.MediaColumns.MIME_TYPE, "text/plain")
                    put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, contentValues)
                if (uri != null) {
                    resolver.openOutputStream(uri)?.use { out ->
                        out.write(textContent.toByteArray(Charsets.UTF_8))
                    }
                    contentValues.clear()
                    contentValues.put(MediaStore.MediaColumns.IS_PENDING, 0)
                    resolver.update(uri, contentValues, null, null)
                }
                uri
            } else {
                val publicDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (publicDir.exists() || publicDir.mkdirs()) {
                    val targetFile = File(publicDir, displayName)
                    targetFile.writeText(textContent, Charsets.UTF_8)
                    android.media.MediaScannerConnection.scanFile(
                        context,
                        arrayOf(targetFile.absolutePath),
                        arrayOf("text/plain"),
                        null
                    )
                    Uri.fromFile(targetFile)
                } else null
            }
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    fun getPdfUri(context: Context, file: File): Uri {
        return FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
    }

    fun openPdf(context: Context, file: File) {
        val uri = getPdfUri(context, file)
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/pdf")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val chooser = Intent.createChooser(intent, "Open Receipt PDF")
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(chooser)
    }

    fun sharePdf(context: Context, file: File) {
        val uri = getPdfUri(context, file)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "application/pdf"
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(intent, "Share Bill")
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(chooser)
    }
}
