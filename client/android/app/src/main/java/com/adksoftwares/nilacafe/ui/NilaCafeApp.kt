package com.adksoftwares.nilacafe.ui

import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.os.Environment
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import com.adksoftwares.nilacafe.util.ReceiptPdfGenerator
import com.adksoftwares.nilacafe.util.ReceiptPaperSize
import com.adksoftwares.nilacafe.util.RemoteSyncEngine
import com.adksoftwares.nilacafe.util.OnlineAuthResult
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import java.io.File
import java.io.FileOutputStream
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

// ==================== DATA MODELS ====================

data class PosAccount(
    val username: String,
    val password: String,
    val shopName: String,
    val shopAddress: String = "",
    val shopPhone: String = "",
    val role: String = "owner",
    val active: Boolean = true
)


data class PosProduct(
    val id: String,
    val code: String,
    val name: String,
    val category: String,
    val normalPrice: Double,
    val takeawayPrice: Double,
    val stock: Int = 50
)

data class CartLine(
    val product: PosProduct,
    val quantity: Int,
    val orderType: String, // "Dining" | "Takeaway" | "Table"
    val tableNumber: String? = null // e.g. "Table 1"
)

data class PosSaleItem(
    val name: String,
    val code: String,
    val category: String,
    val quantity: Int,
    val unitPrice: Double,
    val lineTotal: Double,
    val orderType: String,
    val tableNumber: String? = null
)

data class PosSale(
    val id: String,
    val billNumber: String,
    val dateStr: String,
    val dateIso: String, // "YYYY-MM-DD"
    val yearStr: String, // "YYYY"
    val monthStr: String, // "YYYY-MM"
    val timestamp: Long,
    val orderType: String, // "Takeaway" | "Dining" | "Table"
    val tableNumber: String? = null,
    val items: List<PosSaleItem>,
    val subtotal: Double,
    val discount: Double = 0.0,
    val total: Double,
    val paymentMethod: String = "Cash",
    val amountReceived: Double = total,
    val changeDue: Double = 0.0,
    val printedCopies: Int = 1
)

// ==================== INITIAL DEFAULT DATA ====================

val SAMPLE_CAFE_PRODUCTS = listOf(
    PosProduct("p1", "TEA001", "Tea", "Drinks", 100.0, 130.0, 100),
    PosProduct("p2", "BUN001", "Round Chocolate Bun (Soft & Gooey)", "Buns", 200.0, 200.0, 50),
    PosProduct("p3", "BUN002", "Long Chocolate Bun (With KitKat)", "Buns", 300.0, 300.0, 50),
    PosProduct("p4", "BUR001", "Burger (Normal)", "Burgers", 150.0, 150.0, 50),
    PosProduct("p5", "BUR002", "Burger (Special)", "Burgers", 250.0, 250.0, 50),
    PosProduct("p6", "SAN001", "Sandwich (Normal)", "Sandwiches", 150.0, 150.0, 50),
    PosProduct("p7", "SAN002", "Sandwich (Special)", "Sandwiches", 250.0, 250.0, 50)
)

private val DEFAULT_PRODUCTS = SAMPLE_CAFE_PRODUCTS
private val DEFAULT_SALES = emptyList<PosSale>()

// ==================== HELPER UTILITIES ====================

fun centerString(str: String, width: Int): String {
    val s = str.trim()
    if (s.length >= width) return s.take(width)
    val pad = (width - s.length) / 2
    return " ".repeat(pad) + s
}

fun generateReceiptText(
    sale: PosSale,
    shopName: String,
    shopAddress: String,
    shopPhone: String,
    copiesCount: Int
): String {
    val cols = 42
    val div = "-".repeat(cols)
    val doubleDiv = "=".repeat(cols)
    val sb = StringBuilder()
    sb.appendLine(doubleDiv)
    sb.appendLine(centerString(shopName.uppercase(), cols))
    sb.appendLine(centerString(shopAddress, cols))
    sb.appendLine(centerString("Tel: $shopPhone", cols))
    sb.appendLine(doubleDiv)
    sb.appendLine(centerString("TAX INVOICE / RECEIPT", cols))
    sb.appendLine(div)
    sb.appendLine("Invoice      : ${sale.billNumber}")
    sb.appendLine("Payment      : ${sale.paymentMethod.uppercase()}")
    val orderTypeStr = when (sale.orderType) {
        "Table" -> "DINING (Table ${sale.tableNumber ?: "1"})"
        "Dining" -> "DINING"
        else -> "TAKEAWAY"
    }
    sb.appendLine("Order Type   : $orderTypeStr")
    sb.appendLine("Customer     : Cash / Walk-in")
    sb.appendLine("Date & Time  : ${sale.dateStr}")
    sb.appendLine(div)
    sb.appendLine(String.format(Locale.US, "%-20s %4s %8s %8s", "ITEM", "QTY", "PRICE", "TOTAL"))
    sb.appendLine(div)
    for (item in sale.items) {
        sb.appendLine(String.format(Locale.US, "%-20s %4d %8.2f %8.2f", item.name.take(20), item.quantity, item.unitPrice, item.lineTotal))
    }
    sb.appendLine(div)
    sb.appendLine(String.format(Locale.US, "%-24s : Rs. %8.2f", "Subtotal", sale.subtotal))
    if (sale.discount > 0) {
        sb.appendLine(String.format(Locale.US, "%-24s : -Rs. %7.2f", "Total Discount", sale.discount))
    }
    sb.appendLine(doubleDiv)
    sb.appendLine(String.format(Locale.US, "%-24s : Rs. %8.2f", "GRAND TOTAL", sale.total))
    sb.appendLine(doubleDiv)
    sb.appendLine("Payment Method           : ${sale.paymentMethod.uppercase()}")
    sb.appendLine("Payment Status           : PAID")
    sb.appendLine(String.format(Locale.US, "%-24s : Rs. %8.2f", "Amount Received", sale.amountReceived))
    sb.appendLine(String.format(Locale.US, "%-24s : Rs. %8.2f", "Change Due", sale.changeDue))
    sb.appendLine(div)
    sb.appendLine(centerString("Thank you for visiting $shopName!", cols))
    sb.appendLine(centerString("System by ADK Software Solutions", cols))
    sb.appendLine(centerString("adksoftwares.com | contact@adksoftwares.com", cols))
    sb.appendLine(doubleDiv)
    return sb.toString()
}

fun saveReceiptFile(
    context: Context,
    sale: PosSale,
    shopName: String,
    shopAddress: String,
    shopPhone: String,
    copiesCount: Int
): File? {
    return try {
        val pdfFile = com.adksoftwares.nilacafe.util.ReceiptPdfGenerator.generateReceiptPdf(
            context = context,
            sale = sale,
            shopName = shopName,
            shopAddress = shopAddress,
            shopPhone = shopPhone,
            paperSize = com.adksoftwares.nilacafe.util.ReceiptPaperSize.ROLL_80MM
        )
        val textContent = generateReceiptText(sale, shopName, shopAddress, shopPhone, copiesCount)
        com.adksoftwares.nilacafe.util.ReceiptPdfGenerator.saveTextToPublicDownloads(
            context,
            textContent,
            "receipt-${sale.billNumber}.txt"
        )
        pdfFile
    } catch (e: Exception) {
        try {
            val content = generateReceiptText(sale, shopName, shopAddress, shopPhone, copiesCount)
            val file = File(context.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS), "receipt-${sale.billNumber}.txt")
            file.writeText(content)
            file
        } catch (e2: Exception) {
            null
        }
    }
}

fun generatePdfReport(
    context: Context,
    reportTitle: String,
    periodLabel: String,
    salesList: List<PosSale>,
    shopName: String,
    shopAddress: String,
    shopPhone: String
): File? {
    return try {
        val totalRevenue = salesList.sumOf { it.total }
        val totalBills = salesList.size
        val avgOrder = if (totalBills > 0) totalRevenue / totalBills else 0.0

        val itemMap = mutableMapOf<String, Triple<String, Double, Int>>()
        salesList.forEach { sale ->
            sale.items.forEach { item ->
                val prev = itemMap[item.name]
                if (prev == null) {
                    itemMap[item.name] = Triple(item.category, item.unitPrice, item.quantity)
                } else {
                    itemMap[item.name] = Triple(prev.first, prev.second, prev.third + item.quantity)
                }
            }
        }
        val productRows = itemMap.map { (name, trip) ->
            val qty = trip.third
            val revenue = qty * trip.second
            Triple(name, trip.first, Pair(qty, revenue))
        }.sortedByDescending { it.third.second }

        val totalItemsSold = productRows.sumOf { it.third.first }

        val pdfDoc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
        val page = pdfDoc.startPage(pageInfo)
        val canvas: Canvas = page.canvas
        val paint = Paint()

        // 1. Header Banner
        paint.color = android.graphics.Color.rgb(23, 33, 29)
        canvas.drawRect(0f, 0f, 595f, 90f, paint)

        // Shop Title
        paint.color = android.graphics.Color.WHITE
        paint.textSize = 20f
        paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        canvas.drawText(shopName.uppercase(), 30f, 40f, paint)

        // Address & Subtitle
        paint.textSize = 9.5f
        paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
        canvas.drawText("$shopAddress | Tel: $shopPhone", 30f, 60f, paint)
        val nowStr = SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()).format(Date())
        canvas.drawText("Official Financial Report · Generated: $nowStr", 30f, 75f, paint)

        // 2. Report Period Title
        paint.color = android.graphics.Color.rgb(30, 41, 59)
        paint.textSize = 14f
        paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        canvas.drawText("REPORT: ${periodLabel.uppercase()}", 30f, 120f, paint)

        // 3. Metric Boxes
        val boxWidth = 120f
        val boxHeight = 52f
        val boxY = 135f
        val metrics = listOf(
            Pair("TOTAL REVENUE", String.format(Locale.US, "LKR %.2f", totalRevenue)),
            Pair("BILLS COMPLETED", "$totalBills Bills"),
            Pair("ITEMS SOLD", "$totalItemsSold Items"),
            Pair("AVG ORDER VALUE", String.format(Locale.US, "LKR %.2f", avgOrder))
        )

        metrics.forEachIndexed { i, m ->
            val bx = 30f + i * (boxWidth + 14f)
            paint.color = android.graphics.Color.rgb(245, 247, 250)
            canvas.drawRoundRect(bx, boxY, bx + boxWidth, boxY + boxHeight, 8f, 8f, paint)

            paint.color = android.graphics.Color.rgb(100, 116, 139)
            paint.textSize = 8.5f
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            canvas.drawText(m.first, bx + 10f, boxY + 20f, paint)

            paint.color = android.graphics.Color.rgb(15, 23, 42)
            paint.textSize = 11.5f
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            canvas.drawText(m.second, bx + 10f, boxY + 42f, paint)
        }

        // 4. Products Table
        var tableY = 218f
        paint.color = android.graphics.Color.rgb(30, 41, 59)
        paint.textSize = 12f
        paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        canvas.drawText("Itemized Product Sales Breakdown", 30f, tableY, paint)

        tableY += 12f
        paint.color = android.graphics.Color.rgb(23, 33, 29)
        canvas.drawRect(30f, tableY, 565f, tableY + 22f, paint)

        paint.color = android.graphics.Color.WHITE
        paint.textSize = 9f
        paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        canvas.drawText("#", 38f, tableY + 15f, paint)
        canvas.drawText("PRODUCT NAME", 60f, tableY + 15f, paint)
        canvas.drawText("CATEGORY", 260f, tableY + 15f, paint)
        canvas.drawText("QTY", 380f, tableY + 15f, paint)
        canvas.drawText("TOTAL (LKR)", 460f, tableY + 15f, paint)

        tableY += 22f
        paint.textSize = 9f

        if (productRows.isEmpty()) {
            paint.color = android.graphics.Color.GRAY
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.ITALIC)
            canvas.drawText("No items sold in this selected reporting period.", 40f, tableY + 20f, paint)
        } else {
            productRows.forEachIndexed { idx, p ->
                val bg = if (idx % 2 == 0) android.graphics.Color.rgb(255, 255, 255) else android.graphics.Color.rgb(248, 250, 252)
                paint.color = bg
                canvas.drawRect(30f, tableY, 565f, tableY + 20f, paint)

                paint.color = android.graphics.Color.rgb(30, 41, 59)
                paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
                canvas.drawText("${idx + 1}", 38f, tableY + 14f, paint)
                canvas.drawText(p.first.take(30), 60f, tableY + 14f, paint)
                canvas.drawText(p.second, 260f, tableY + 14f, paint)

                paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                canvas.drawText("${p.third.first}", 385f, tableY + 14f, paint)
                canvas.drawText(String.format(Locale.US, "%.2f", p.third.second), 460f, tableY + 14f, paint)

                tableY += 20f
                if (tableY > 780f) return@forEachIndexed
            }
        }

        // 5. Footer
        paint.color = android.graphics.Color.rgb(148, 163, 184)
        paint.textSize = 8f
        paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
        canvas.drawText("$shopName · Automated Business Financial Report · A4 Generated Document", 30f, 820f, paint)

        pdfDoc.finishPage(page)

        val downloadDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        if (!downloadDir.exists()) downloadDir.mkdirs()
        val safeName = periodLabel.replace("[^a-zA-Z0-9_-]".toRegex(), "_")
        val safeShop = shopName.replace("[^a-zA-Z0-9_-]".toRegex(), "_").ifBlank { "POS" }
        val file = File(downloadDir, "${safeShop}_Report_${safeName}_${System.currentTimeMillis()}.pdf")
        val fos = FileOutputStream(file)
        pdfDoc.writeTo(fos)
        fos.close()
        pdfDoc.close()
        file
    } catch (e: Exception) {
        null
    }
}

fun openPdfFile(context: Context, file: File) {
    try {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/pdf")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(Intent.createChooser(intent, "Open Report PDF"))
    } catch (e: Exception) {
        try {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "application/pdf"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(intent, "Share Report PDF"))
        } catch (e2: Exception) {
            Toast.makeText(context, "Saved to Downloads: ${file.name}", Toast.LENGTH_LONG).show()
        }
    }
}

// ==================== SECURE POS LOGIN & ADMIN PROVISIONING SCREEN ====================

@Composable
fun PosLoginScreen(
    accounts: List<PosAccount>,
    cloudServerUrl: String,
    onLoginSuccess: (account: PosAccount) -> Unit,
    onAdminCreateAccount: (username: String, pwd: String, shopName: String, address: String, phone: String) -> Unit
) {
    var username by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf("") }
    var isAuthenticating by remember { mutableStateOf(false) }
    val coroutineScope = rememberCoroutineScope()

    // Admin Account Provisioning Dialog States
    var showAdminAuthDialog by remember { mutableStateOf(false) }
    var adminMasterPinInput by remember { mutableStateOf("") }
    var adminPinError by remember { mutableStateOf(false) }
    var showProvisionAccountDialog by remember { mutableStateOf(false) }

    // Provisioning Form Fields
    var newShopName by remember { mutableStateOf("") }
    var newUsername by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var newAddress by remember { mutableStateOf("") }
    var newPhone by remember { mutableStateOf("") }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF0F172A)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            contentAlignment = Alignment.Center
        ) {
            Card(
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                elevation = CardDefaults.cardElevation(10.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
            ) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = Color(0xFFECFDF5),
                        modifier = Modifier.size(58.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                Icons.Default.Lock,
                                contentDescription = null,
                                tint = Color(0xFF047857),
                                modifier = Modifier.size(32.dp)
                            )
                        }
                    }

                    Spacer(Modifier.height(14.dp))
                    Text(
                        "SmartPOS Terminal",
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 22.sp,
                        color = Color(0xFF0F172A)
                    )
                    Text(
                        "Sign In with Admin-Provided Credentials",
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp,
                        color = Color(0xFF047857),
                        modifier = Modifier.padding(top = 2.dp)
                    )
                    Text(
                        "Enter the shop username and password issued by your administrator to launch this POS terminal.",
                        fontSize = 11.sp,
                        color = Color.Gray,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 4.dp, bottom = 18.dp)
                    )

                    if (errorMessage.isNotBlank()) {
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = Color(0xFFFEE2E2),
                            border = BorderStroke(1.dp, Color(0xFFFCA5A5)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 12.dp)
                        ) {
                            Row(
                                Modifier.padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Default.ErrorOutline, contentDescription = null, tint = Color(0xFFDC2626), modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(errorMessage, color = Color(0xFFB91C1C), fontSize = 11.sp, fontWeight = FontWeight.Medium)
                            }
                        }
                    }

                    OutlinedTextField(
                        value = username,
                        onValueChange = {
                            username = it
                            errorMessage = ""
                        },
                        label = { Text("Username / Shop ID") },
                        placeholder = { Text("e.g. admin or shop username") },
                        leadingIcon = { Icon(Icons.Default.Person, null, tint = Color.Gray) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    )

                    Spacer(Modifier.height(10.dp))

                    OutlinedTextField(
                        value = password,
                        onValueChange = {
                            password = it
                            errorMessage = ""
                        },
                        label = { Text("Password") },
                        placeholder = { Text("Enter password") },
                        leadingIcon = { Icon(Icons.Default.Lock, null, tint = Color.Gray) },
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    if (showPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                    contentDescription = "Toggle password",
                                    tint = Color.Gray
                                )
                            }
                        },
                        visualTransformation = if (showPassword) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    )

                    Spacer(Modifier.height(18.dp))

                    Button(
                        onClick = {
                            val uTrim = username.trim()
                            val pTrim = password.trim()
                            if (uTrim.isBlank() || pTrim.isBlank()) {
                                errorMessage = "Please enter both username and password."
                                return@Button
                            }

                            // 1. Direct local cache match
                            val matched = accounts.find {
                                (it.username.equals(uTrim, ignoreCase = true) || (it.role == "owner" && uTrim.equals("Nila Cafe", ignoreCase = true))) &&
                                it.password == pTrim
                            }

                            if (matched != null) {
                                onLoginSuccess(matched)
                                return@Button
                            }

                            // 2. Built-in defaults for Nila Cafe & Admin
                            if ((uTrim.equals("nilacafe@gmail.com", ignoreCase = true) || uTrim.equals("owner@counterpoint.local", ignoreCase = true) || uTrim.equals("Nila Cafe", ignoreCase = true)) && pTrim == "nila_cafe@123") {
                                onLoginSuccess(
                                    PosAccount(
                                        username = "nilacafe@gmail.com",
                                        password = "nila_cafe@123",
                                        shopName = "Nila Cafe",
                                        shopAddress = "Kaalikovil Road, Arayampathy, Batticaloa",
                                        shopPhone = "077 077 0738",
                                        role = "owner"
                                    )
                                )
                                return@Button
                            }

                            if (uTrim.equals("admin", ignoreCase = true) && pTrim == "admin123") {
                                onLoginSuccess(
                                    PosAccount(
                                        username = "admin",
                                        password = "admin123",
                                        shopName = "My Store",
                                        shopAddress = "Main Street",
                                        shopPhone = "077 123 4567",
                                        role = "admin"
                                    )
                                )
                                return@Button
                            }

                            // 3. Online Server Authentication
                            coroutineScope.launch {
                                isAuthenticating = true
                                errorMessage = ""

                                val endpoints = listOf(
                                    cloudServerUrl,
                                    "http://192.168.8.120:4005/api",
                                    "http://10.0.2.2:4005/api",
                                    "http://127.0.0.1:4005/api"
                                ).filter { it.isNotBlank() }.distinct()

                                var authSuccess: OnlineAuthResult.Success? = null
                                var lastErrMsg = "Invalid username or password! Please contact your administrator."

                                for (ep in endpoints) {
                                    when (val res = RemoteSyncEngine.authenticateOnline(ep, uTrim, pTrim)) {
                                        is OnlineAuthResult.Success -> {
                                            authSuccess = res
                                            break
                                        }
                                        is OnlineAuthResult.Failure -> {
                                            lastErrMsg = res.message
                                        }
                                    }
                                }

                                isAuthenticating = false

                                if (authSuccess != null) {
                                    val newAcc = PosAccount(
                                        username = authSuccess.username,
                                        password = pTrim,
                                        shopName = authSuccess.shopName,
                                        shopAddress = authSuccess.address,
                                        shopPhone = authSuccess.phone,
                                        role = authSuccess.role
                                    )
                                    onLoginSuccess(newAcc)
                                } else {
                                    errorMessage = lastErrMsg
                                }
                            }
                        },
                        enabled = !isAuthenticating,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF047857))
                    ) {
                        if (isAuthenticating) {
                            CircularProgressIndicator(color = Color.White, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                            Spacer(Modifier.width(8.dp))
                            Text("Authenticating...")
                        } else {
                            Text("Sign In to POS", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Spacer(Modifier.width(8.dp))
                            Icon(Icons.Default.ArrowForward, contentDescription = null, modifier = Modifier.size(18.dp))
                        }
                    }

                    Spacer(Modifier.height(16.dp))

                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = Color(0xFFF8FAFC),
                        border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            Modifier.padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.Shield, contentDescription = null, tint = Color(0xFF64748B), modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(
                                "Client Registration Disabled: Only Administrator can provision shop accounts.",
                                fontSize = 10.sp,
                                color = Color(0xFF64748B)
                            )
                        }
                    }

                    Spacer(Modifier.height(12.dp))

                    TextButton(
                        onClick = {
                            adminMasterPinInput = ""
                            adminPinError = false
                            showAdminAuthDialog = true
                        }
                    ) {
                        Icon(Icons.Default.AdminPanelSettings, contentDescription = null, tint = Color(0xFF047857), modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Admin: Provision New Shop Account", color = Color(0xFF047857), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }

    // 1. Master Admin Password Prompt Dialog
    if (showAdminAuthDialog) {
        AlertDialog(
            onDismissRequest = { showAdminAuthDialog = false },
            title = { Text("Admin Authentication Required", fontWeight = FontWeight.Bold, fontSize = 15.sp) },
            text = {
                Column {
                    Text(
                        "Enter the Master Administrator Password to provision a new shop account:",
                        fontSize = 12.sp,
                        color = Color.DarkGray
                    )
                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = adminMasterPinInput,
                        onValueChange = {
                            adminMasterPinInput = it
                            adminPinError = false
                        },
                        label = { Text("Admin Master Password") },
                        placeholder = { Text("Enter admin password") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        isError = adminPinError,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    )
                    if (adminPinError) {
                        Text("Incorrect Admin Master Password!", color = Color.Red, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp))
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (adminMasterPinInput.trim() == "admin123" || adminMasterPinInput.trim() == "Adk@2026") {
                            showAdminAuthDialog = false
                            newShopName = ""
                            newUsername = ""
                            newPassword = ""
                            newAddress = ""
                            newPhone = ""
                            showProvisionAccountDialog = true
                        } else {
                            adminPinError = true
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF047857))
                ) {
                    Text("Unlock")
                }
            },
            dismissButton = {
                OutlinedButton(onClick = { showAdminAuthDialog = false }) {
                    Text("Cancel")
                }
            }
        )
    }

    // 2. Provision New Account Dialog (Admin Only)
    if (showProvisionAccountDialog) {
        AlertDialog(
            onDismissRequest = { showProvisionAccountDialog = false },
            title = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Storefront, contentDescription = null, tint = Color(0xFF047857), modifier = Modifier.size(22.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Provision New Shop Account", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                }
            },
            text = {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                ) {
                    Text(
                        "Create a dedicated shop login. The user will use these credentials to sign into the POS.",
                        fontSize = 11.sp,
                        color = Color.Gray,
                        modifier = Modifier.padding(bottom = 12.dp)
                    )

                    OutlinedTextField(
                        value = newShopName,
                        onValueChange = { newShopName = it },
                        label = { Text("Shop / Business Name *") },
                        placeholder = { Text("e.g. Kandy Cafe, City Mart") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp)
                    )
                    Spacer(Modifier.height(8.dp))

                    OutlinedTextField(
                        value = newUsername,
                        onValueChange = { newUsername = it },
                        label = { Text("Login Username *") },
                        placeholder = { Text("e.g. kandycafe") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp)
                    )
                    Spacer(Modifier.height(8.dp))

                    OutlinedTextField(
                        value = newPassword,
                        onValueChange = { newPassword = it },
                        label = { Text("Login Password *") },
                        placeholder = { Text("e.g. 123456") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp)
                    )
                    Spacer(Modifier.height(8.dp))

                    OutlinedTextField(
                        value = newAddress,
                        onValueChange = { newAddress = it },
                        label = { Text("Shop Street / Address") },
                        placeholder = { Text("e.g. Main Street, Kandy") },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp)
                    )
                    Spacer(Modifier.height(8.dp))

                    OutlinedTextField(
                        value = newPhone,
                        onValueChange = { newPhone = it },
                        label = { Text("Shop Contact Phone") },
                        placeholder = { Text("e.g. 077 123 4567") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp)
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (newShopName.isBlank() || newUsername.isBlank() || newPassword.isBlank()) return@Button
                        onAdminCreateAccount(newUsername, newPassword, newShopName, newAddress, newPhone)
                        showProvisionAccountDialog = false
                    },
                    enabled = newShopName.isNotBlank() && newUsername.isNotBlank() && newPassword.isNotBlank(),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF047857))
                ) {
                    Text("Provision Account")
                }
            },
            dismissButton = {
                OutlinedButton(onClick = { showProvisionAccountDialog = false }) {
                    Text("Cancel")
                }
            }
        )
    }
}

// ==================== MAIN COMPOSABLE APP ====================

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NilaCafeApp() {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("smart_pos_prefs", Context.MODE_PRIVATE) }
    val gson = remember { Gson() }
    val coroutineScope = rememberCoroutineScope()

    // Remote Cloud Sync State
    var cloudServerUrl by remember {
        mutableStateOf(prefs.getString("cloud_server_url", "http://192.168.8.120:4005/api") ?: "http://192.168.8.120:4005/api")
    }
    var isSyncingRemote by remember { mutableStateOf(false) }

    // Accounts Registry State
    var accountsList by remember {
        val saved = prefs.getString("shop_accounts_json", null)
        val initialList = if (saved != null) {
            try {
                val type = object : TypeToken<List<PosAccount>>() {}.type
                gson.fromJson<List<PosAccount>>(saved, type) ?: emptyList()
            } catch (e: Exception) {
                emptyList()
            }
        } else {
            emptyList()
        }

        val defaultAccounts = listOf(
            PosAccount(
                username = "nilacafe@gmail.com",
                password = "nila_cafe@123",
                shopName = "Nila Cafe",
                shopAddress = "Kaalikovil Road, Arayampathy, Batticaloa",
                shopPhone = "077 077 0738",
                role = "owner"
            ),
            PosAccount(
                username = "owner@counterpoint.local",
                password = "nila_cafe@123",
                shopName = "Nila Cafe",
                shopAddress = "Kaalikovil Road, Arayampathy, Batticaloa",
                shopPhone = "077 077 0738",
                role = "owner"
            ),
            PosAccount(
                username = "admin",
                password = "admin123",
                shopName = "My Store",
                shopAddress = "Main Street",
                shopPhone = "077 123 4567",
                role = "admin"
            )
        )

        val merged = (defaultAccounts + initialList).distinctBy { it.username.lowercase() }
        mutableStateOf(merged)
    }

    fun saveAccounts(newAccounts: List<PosAccount>) {
        accountsList = newAccounts
        prefs.edit().putString("shop_accounts_json", gson.toJson(newAccounts)).apply()
    }

    // User Session State: Is User Currently Logged In?
    var isLoggedIn by remember {
        mutableStateOf(prefs.getBoolean("is_logged_in", false))
    }
    var currentLoggedInUser by remember {
        mutableStateOf(prefs.getString("logged_in_username", "admin") ?: "admin")
    }

    // Navigation Tab: "POS", "Orders", "Products", "Reports", "Settings"
    var selectedTab by remember { mutableStateOf("POS") }

    // Shop Information State
    var shopName by remember {
        mutableStateOf(prefs.getString("shop_name", "My Store") ?: "My Store")
    }
    var shopAddress by remember {
        mutableStateOf(prefs.getString("shop_address", "") ?: "")
    }
    var shopPhone by remember {
        mutableStateOf(prefs.getString("shop_phone", "") ?: "")
    }
    var userPassword by remember {
        mutableStateOf(prefs.getString("user_password", "admin123") ?: "admin123")
    }

    // Products State
    var products by remember {
        val saved = prefs.getString("products_json", null)
        val initial = if (saved != null && saved != "[]") {
            try {
                val type = object : TypeToken<List<PosProduct>>() {}.type
                val parsed: List<PosProduct>? = gson.fromJson(saved, type)
                if (parsed.isNullOrEmpty()) SAMPLE_CAFE_PRODUCTS else parsed
            } catch (e: Exception) {
                SAMPLE_CAFE_PRODUCTS
            }
        } else {
            SAMPLE_CAFE_PRODUCTS
        }
        mutableStateOf(initial)
    }

    fun saveProducts(newProducts: List<PosProduct>) {
        products = newProducts
        prefs.edit().putString("products_json", gson.toJson(newProducts)).apply()
    }

    fun syncProductsWithServer(showFeedback: Boolean = false) {
        if (cloudServerUrl.isBlank()) return
        coroutineScope.launch {
            try {
                val dtos = RemoteSyncEngine.fetchProductsOnline(cloudServerUrl, shopName)
                if (dtos != null && dtos.isNotEmpty()) {
                    val serverProducts = dtos.filter { it.active != false && !it.name.isNullOrBlank() }.map { dto ->
                        val nPrice = dto.normal_price ?: dto.takeaway_price ?: 0.0
                        val tPrice = dto.takeaway_price ?: nPrice
                        PosProduct(
                            id = dto.id ?: ("p_" + (dto.code ?: dto.name ?: "item").hashCode()),
                            code = dto.code ?: "PRD",
                            name = dto.name ?: "Product",
                            category = dto.category ?: "General",
                            normalPrice = nPrice,
                            takeawayPrice = tPrice,
                            stock = dto.stock ?: 50
                        )
                    }

                    if (serverProducts.isNotEmpty()) {
                        val serverIds = serverProducts.map { it.id }.toSet()
                        val serverCodes = serverProducts.map { it.code.trim().lowercase() }.toSet()
                        val localOnly = products.filter { it.id !in serverIds && it.code.trim().lowercase() !in serverCodes }
                        val merged = serverProducts + localOnly
                        saveProducts(merged)
                        if (showFeedback) {
                            Toast.makeText(context, "Cloud sync: ${serverProducts.size} product(s) synchronized!", Toast.LENGTH_SHORT).show()
                        }
                    }
                } else if (showFeedback) {
                    Toast.makeText(context, "Could not reach server to sync products.", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                if (showFeedback) {
                    Toast.makeText(context, "Sync error: ${e.localizedMessage}", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    // Sales History State (Persistent past bills)
    var salesHistory by remember {
        val saved = prefs.getString("sales_history_json", null)
        val initial = if (saved != null) {
            try {
                val type = object : TypeToken<List<PosSale>>() {}.type
                gson.fromJson<List<PosSale>>(saved, type) ?: DEFAULT_SALES
            } catch (e: Exception) {
                DEFAULT_SALES
            }
        } else {
            DEFAULT_SALES
        }
        mutableStateOf(initial)
    }

    fun saveSalesHistory(newSales: List<PosSale>) {
        salesHistory = newSales
        prefs.edit().putString("sales_history_json", gson.toJson(newSales)).apply()
    }

    // Background Remote Sync Worker: Polls server for admin instructions & product sync
    LaunchedEffect(cloudServerUrl, shopName) {
        if (cloudServerUrl.isNotBlank()) {
            syncProductsWithServer(showFeedback = false)
            while (true) {
                try {
                    RemoteSyncEngine.checkAndExecuteRemoteCommands(
                        context = context,
                        serverBaseUrl = cloudServerUrl,
                        shopName = shopName,
                        onClearAllBills = {
                            saveSalesHistory(emptyList())
                            Toast.makeText(context, "Cloud sync: All test bills cleared by admin instruction!", Toast.LENGTH_LONG).show()
                        },
                        onDeleteBill = { bNo ->
                            val updated = salesHistory.filter { it.billNumber != bNo && it.id != bNo }
                            saveSalesHistory(updated)
                            Toast.makeText(context, "Cloud sync: Bill #$bNo removed by admin instruction!", Toast.LENGTH_SHORT).show()
                        },
                        onCreateAccount = { u, p, s, a, ph ->
                            val newAcc = PosAccount(username = u, password = p, shopName = s, shopAddress = a, shopPhone = ph)
                            val updated = accountsList.filter { !it.username.equals(u, ignoreCase = true) } + newAcc
                            saveAccounts(updated)
                            Toast.makeText(context, "Cloud sync: Provisioned account for $s ($u)", Toast.LENGTH_LONG).show()
                        },
                        onSyncProducts = {
                            syncProductsWithServer(showFeedback = true)
                        }
                    )
                    // Periodic product catalog sync
                    syncProductsWithServer(showFeedback = false)
                } catch (e: Exception) {
                    // Ignore network connection drops
                }
                delay(12000) // Poll every 12 seconds
            }
        }
    }

    fun triggerRemoteSync() {
        coroutineScope.launch {
            isSyncingRemote = true
            syncProductsWithServer(showFeedback = false)
            val count = RemoteSyncEngine.checkAndExecuteRemoteCommands(
                context = context,
                serverBaseUrl = cloudServerUrl,
                shopName = shopName,
                onClearAllBills = {
                    saveSalesHistory(emptyList())
                },
                onDeleteBill = { bNo ->
                    val updated = salesHistory.filter { it.billNumber != bNo && it.id != bNo }
                    saveSalesHistory(updated)
                },
                onSyncProducts = {
                    syncProductsWithServer(showFeedback = false)
                }
            )
            isSyncingRemote = false
            if (count > 0) {
                Toast.makeText(context, "Executed $count remote admin command(s)!", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(context, "Cloud sync complete. Menu & orders synchronized.", Toast.LENGTH_SHORT).show()
            }
        }
    }

    // POS State
    var search by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("All") }
    // Order Type: "Dining" | "Takeaway" | "Table"
    var orderType by remember { mutableStateOf("Takeaway") }
    var selectedTable by remember { mutableStateOf("Table 1") }
    var cart by remember { mutableStateOf(listOf<CartLine>()) }

    // Orders Sub-tab State
    var ordersSubTab by remember { mutableStateOf(if (cart.isNotEmpty()) "cart" else "history") }
    var orderSearchQuery by remember { mutableStateOf("") }

    // Dialog & Flow States
    var showProductDialog by remember { mutableStateOf(false) }
    var editingProduct by remember { mutableStateOf<PosProduct?>(null) }

    // Print Copies Prompt State
    var showCopiesPromptDialog by remember { mutableStateOf(false) }
    var copiesCount by remember { mutableStateOf(1) }
    var saleToPrint by remember { mutableStateOf<PosSale?>(null) }
    var isReprintAction by remember { mutableStateOf(false) }
    var checkoutPaymentMethod by remember { mutableStateOf("Cash") }
    var cashReceivedInput by remember { mutableStateOf("") }

    // Receipt Preview Dialog State
    var showReceiptDialog by remember { mutableStateOf(false) }
    var activeReceiptSale by remember { mutableStateOf<PosSale?>(null) }
    var receiptPaperSize by remember { mutableStateOf(ReceiptPaperSize.ROLL_80MM) }

    val currency = remember { NumberFormat.getCurrencyInstance(Locale("en", "LK")) }
    // Price Rule: "table kum dining oda price thaan varum"
    // Takeaway uses takeawayPrice; Dining and Table use normalPrice
    val cartTotal = cart.sumOf { line ->
        val unitPrice = if (line.orderType == "Takeaway") line.product.takeawayPrice else line.product.normalPrice
        unitPrice * line.quantity
    }

    if (!isLoggedIn) {
        PosLoginScreen(
            accounts = accountsList,
            cloudServerUrl = cloudServerUrl,
            onLoginSuccess = { account ->
                isLoggedIn = true
                currentLoggedInUser = account.username
                shopName = account.shopName
                shopAddress = account.shopAddress
                shopPhone = account.shopPhone
                userPassword = account.password
                val updated = accountsList.filter { !it.username.equals(account.username, ignoreCase = true) } + account
                saveAccounts(updated)
                if (products.isEmpty() || account.username.contains("nila", ignoreCase = true) || account.shopName.contains("Nila", ignoreCase = true)) {
                    if (products.isEmpty()) {
                        saveProducts(SAMPLE_CAFE_PRODUCTS)
                    }
                }
                syncProductsWithServer(showFeedback = false)
                prefs.edit()
                    .putBoolean("is_logged_in", true)
                    .putString("logged_in_username", account.username)
                    .putString("shop_name", account.shopName)
                    .putString("shop_address", account.shopAddress)
                    .putString("shop_phone", account.shopPhone)
                    .putString("user_password", account.password)
                    .apply()
                Toast.makeText(context, "Welcome back to ${account.shopName}!", Toast.LENGTH_SHORT).show()
            },
            onAdminCreateAccount = { u, p, s, a, ph ->
                val newAcc = PosAccount(username = u.trim(), password = p.trim(), shopName = s.trim(), shopAddress = a.trim(), shopPhone = ph.trim())
                val updated = accountsList.filter { !it.username.equals(u.trim(), ignoreCase = true) } + newAcc
                saveAccounts(updated)
                Toast.makeText(context, "Account provisioned for $s! Username: $u", Toast.LENGTH_LONG).show()
            }
        )
        return
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = Color.White, tonalElevation = 6.dp) {
                listOf(
                    Triple("POS", Icons.Default.PointOfSale, "POS"),
                    Triple("Orders", Icons.Default.ReceiptLong, if (cart.isNotEmpty()) "Orders (${cart.sumOf { it.quantity }})" else "Orders"),
                    Triple("Products", Icons.Default.Inventory2, "Products"),
                    Triple("Reports", Icons.Default.BarChart, "Reports"),
                    Triple("Settings", Icons.Default.Settings, "Settings")
                ).forEach { (tab, icon, label) ->
                    NavigationBarItem(
                        selected = selectedTab == tab,
                        onClick = {
                            selectedTab = tab
                            if (tab == "Orders") {
                                ordersSubTab = if (cart.isNotEmpty()) "cart" else "history"
                            }
                        },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label, fontSize = 11.sp, fontWeight = if (selectedTab == tab) FontWeight.Bold else FontWeight.Normal) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Color(0xFF17211D),
                            selectedTextColor = Color(0xFF17211D),
                            indicatorColor = Color(0xFFE2EBE6)
                        )
                    )
                }
            }
        }
    ) { padding ->
        Column(
            Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp, vertical = 12.dp)
        ) {
            // Header Bar
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        shopName.uppercase().ifBlank { "SMARTPOS" },
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF17211D)
                    )
                    Text(
                        when (selectedTab) {
                            "POS" -> {
                                if (orderType == "Table") "Register · $selectedTable (Dining Price)"
                                else "Register · $orderType"
                            }
                            "Orders" -> "Orders & Past Bills"
                            "Products" -> "Products & Catalogue"
                            "Reports" -> "Sales Reports & PDF Export"
                            else -> "Settings & Info"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.Gray
                    )
                }
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Color(0xFFE2EBE6)
                ) {
                    Text(
                        shopName,
                        Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF17211D)
                    )
                }
            }

            Spacer(Modifier.height(10.dp))

            when (selectedTab) {
                // ==================== 1. POS TAB ====================
                "POS" -> {
                    // Order Channel Toggle: Dining vs Takeaway vs Table
                    // "pos la dining and take away oda table um irukanum. table kum dining oda price thaan varum"
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .padding(bottom = 6.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (orderType == "Dining") Color(0xFF17211D) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { orderType = "Dining" }
                        ) {
                            Text(
                                "🍽️ Dining\n(Normal)",
                                Modifier.padding(vertical = 8.dp),
                                textAlign = TextAlign.Center,
                                color = if (orderType == "Dining") Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                lineHeight = 14.sp
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (orderType == "Takeaway") Color(0xFF047857) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { orderType = "Takeaway" }
                        ) {
                            Text(
                                "🛍️ Takeaway\n(Takeaway)",
                                Modifier.padding(vertical = 8.dp),
                                textAlign = TextAlign.Center,
                                color = if (orderType == "Takeaway") Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                lineHeight = 14.sp
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (orderType == "Table") Color(0xFF1E3A8A) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { orderType = "Table" }
                        ) {
                            Text(
                                "🪑 Table\n(Dining Price)",
                                Modifier.padding(vertical = 8.dp),
                                textAlign = TextAlign.Center,
                                color = if (orderType == "Table") Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                lineHeight = 14.sp
                            )
                        }
                    }

                    // Table Selection Chips when "Table" is active
                    if (orderType == "Table") {
                        val tables = listOf("Table 1", "Table 2", "Table 3", "Table 4", "Table 5", "Table 6", "Table 7", "Table 8", "Balcony 1", "VIP")
                        LazyRow(
                            Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            items(tables) { tab ->
                                FilterChip(
                                    selected = selectedTable == tab,
                                    onClick = { selectedTable = tab },
                                    label = {
                                        Text(
                                            tab,
                                            fontSize = 11.sp,
                                            fontWeight = if (selectedTable == tab) FontWeight.Bold else FontWeight.Normal
                                        )
                                    },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = Color(0xFF1E3A8A),
                                        selectedLabelColor = Color.White
                                    )
                                )
                            }
                        }
                    }

                    // Search & Category Chips
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        placeholder = { Text("Search tea, buns, burger, sandwich…") },
                        leadingIcon = { Icon(Icons.Default.Search, null) },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp)
                    )

                    Spacer(Modifier.height(8.dp))

                    val categories = listOf("All", "Drinks", "Buns", "Burgers", "Sandwiches")
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        categories.forEach { cat ->
                            FilterChip(
                                selected = selectedCategory == cat,
                                onClick = { selectedCategory = cat },
                                label = { Text(cat, fontSize = 11.sp) }
                            )
                        }
                    }

                    Spacer(Modifier.height(8.dp))

                    val filteredProducts = products.filter {
                        (selectedCategory == "All" || it.category == selectedCategory) &&
                                (it.name.contains(search, ignoreCase = true) || it.code.contains(search, ignoreCase = true))
                    }

                    // Products Grid
                    LazyVerticalGrid(
                        columns = GridCells.Fixed(2),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        items(filteredProducts) { prod ->
                            // "table kum dining oda price thaan varum"
                            val activePrice = if (orderType == "Takeaway") prod.takeawayPrice else prod.normalPrice
                            ElevatedCard(
                                shape = RoundedCornerShape(12.dp),
                                colors = CardDefaults.elevatedCardColors(containerColor = Color.White),
                                elevation = CardDefaults.cardElevation(2.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        val targetTable = if (orderType == "Table") selectedTable else null
                                        val existing = cart.find { it.product.id == prod.id && it.orderType == orderType && it.tableNumber == targetTable }
                                        cart = if (existing != null) {
                                            cart.map {
                                                if (it.product.id == prod.id && it.orderType == orderType && it.tableNumber == targetTable) it.copy(quantity = it.quantity + 1) else it
                                            }
                                        } else {
                                            cart + CartLine(prod, 1, orderType, targetTable)
                                        }
                                        val note = if (orderType == "Table") "$selectedTable (Dining Price)" else orderType
                                        Toast.makeText(context, "Added ${prod.name} ($note)", Toast.LENGTH_SHORT).show()
                                    }
                            ) {
                                Column(Modifier.padding(10.dp)) {
                                    val emoji = when (prod.category) {
                                        "Drinks" -> "☕"
                                        "Buns" -> "🥯"
                                        "Burgers" -> "🍔"
                                        "Sandwiches" -> "🥪"
                                        else -> "🍽️"
                                    }
                                    Text(emoji, fontSize = 24.sp)
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        prod.name,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.sp,
                                        maxLines = 2,
                                        lineHeight = 16.sp
                                    )
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        currency.format(activePrice),
                                        fontWeight = FontWeight.ExtraBold,
                                        fontSize = 14.sp,
                                        color = when (orderType) {
                                            "Takeaway" -> Color(0xFF047857)
                                            "Table" -> Color(0xFF1E3A8A)
                                            else -> MaterialTheme.colorScheme.primary
                                        }
                                    )
                                    if (orderType == "Table") {
                                        Text(
                                            "$selectedTable · Dining Price",
                                            fontSize = 9.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = Color(0xFF1E3A8A)
                                        )
                                    } else if (prod.takeawayPrice != prod.normalPrice) {
                                        Text(
                                            "Normal: ${currency.format(prod.normalPrice)}",
                                            fontSize = 9.sp,
                                            color = Color.Gray
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Bottom Order Bar (Active Cart)
                    if (cart.isNotEmpty()) {
                        Surface(
                            color = Color(0xFF17211D),
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 8.dp)
                                .clickable {
                                    val saleId = "s-${System.currentTimeMillis()}"
                                    val prefix = shopName.take(4).uppercase().filter { it.isLetterOrDigit() }.ifBlank { "POS" }
                                    val billNo = "$prefix-${(1000..9999).random()}"
                                    val now = Date()
                                    val dateStr = SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()).format(now)
                                    val dateIso = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(now)
                                    val yearStr = SimpleDateFormat("yyyy", Locale.getDefault()).format(now)
                                    val monthStr = SimpleDateFormat("yyyy-MM", Locale.getDefault()).format(now)

                                    val itemsList = cart.map { line ->
                                        // "table kum dining oda price thaan varum"
                                        val unitPrice = if (line.orderType == "Takeaway") line.product.takeawayPrice else line.product.normalPrice
                                        PosSaleItem(
                                            name = line.product.name,
                                            code = line.product.code,
                                            category = line.product.category,
                                            quantity = line.quantity,
                                            unitPrice = unitPrice,
                                            lineTotal = unitPrice * line.quantity,
                                            orderType = line.orderType,
                                            tableNumber = line.tableNumber
                                        )
                                    }

                                    val newSale = PosSale(
                                        id = saleId,
                                        billNumber = billNo,
                                        dateStr = dateStr,
                                        dateIso = dateIso,
                                        yearStr = yearStr,
                                        monthStr = monthStr,
                                        timestamp = System.currentTimeMillis(),
                                        orderType = orderType,
                                        tableNumber = if (orderType == "Table") selectedTable else null,
                                        items = itemsList,
                                        subtotal = cartTotal,
                                        discount = 0.0,
                                        total = cartTotal,
                                        paymentMethod = "Cash",
                                        printedCopies = 1
                                    )
                                    saleToPrint = newSale
                                    isReprintAction = false
                                    copiesCount = 1
                                    checkoutPaymentMethod = "Cash"
                                    cashReceivedInput = ""
                                    showCopiesPromptDialog = true
                                }
                        ) {
                            Row(
                                Modifier.padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    val channelBadge = if (orderType == "Table") "$selectedTable (Dining)" else orderType
                                    Text("${cart.sumOf { it.quantity }} items ($channelBadge)", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                    Text("Tap to Checkout & Print Receipt", color = Color(0xFFB7C9C0), fontSize = 11.sp)
                                }
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(currency.format(cartTotal), color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                                    Icon(Icons.Default.Print, "Print", tint = Color(0xFF10B981))
                                }
                            }
                        }
                    }
                }

                // ==================== 2. ORDERS & BILL HISTORY TAB ====================
                "Orders" -> {
                    // Sub-tab selector: Active Cart vs Past Bills History
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .padding(bottom = 10.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (ordersSubTab == "cart") Color(0xFF17211D) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { ordersSubTab = "cart" }
                        ) {
                            Text(
                                "🛒 Current Cart (${cart.sumOf { it.quantity }})",
                                Modifier.padding(vertical = 10.dp),
                                textAlign = TextAlign.Center,
                                color = if (ordersSubTab == "cart") Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (ordersSubTab == "history") Color(0xFF17211D) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { ordersSubTab = "history" }
                        ) {
                            Text(
                                "📋 Past Bills (${salesHistory.size})",
                                Modifier.padding(vertical = 10.dp),
                                textAlign = TextAlign.Center,
                                color = if (ordersSubTab == "history") Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                    }

                    if (ordersSubTab == "cart") {
                        // Current Cart View
                        if (cart.isEmpty()) {
                            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Icon(Icons.Default.ShoppingBag, null, tint = Color.LightGray, modifier = Modifier.size(60.dp))
                                    Spacer(Modifier.height(12.dp))
                                    Text("Your cart is empty", fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                                    Text("Add items from the POS menu to create an order.", color = Color.Gray, fontSize = 12.sp)
                                    Spacer(Modifier.height(16.dp))
                                    Button(onClick = { selectedTab = "POS" }) { Text("Go to POS") }
                                }
                            }
                        } else {
                            LazyColumn(Modifier.weight(1f)) {
                                items(cart) { line ->
                                    val linePrice = if (line.orderType == "Takeaway") line.product.takeawayPrice else line.product.normalPrice
                                    val lineLabel = if (line.orderType == "Table") "${line.tableNumber ?: "Table"} · Dining Price" else line.orderType
                                    ListItem(
                                        headlineContent = { Text(line.product.name, fontWeight = FontWeight.Bold, fontSize = 14.sp) },
                                        supportingContent = {
                                            Text("$lineLabel · ${currency.format(linePrice)} each", fontSize = 12.sp, color = Color.Gray)
                                        },
                                        trailingContent = {
                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                IconButton(
                                                    onClick = {
                                                        cart = cart.mapNotNull {
                                                            if (it.product.id == line.product.id && it.orderType == line.orderType && it.tableNumber == line.tableNumber) {
                                                                if (it.quantity <= 1) null else it.copy(quantity = it.quantity - 1)
                                                            } else it
                                                        }
                                                    }
                                                ) {
                                                    Icon(Icons.Default.RemoveCircleOutline, "Decrease", tint = Color.Gray)
                                                }
                                                Text("${line.quantity}", fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 4.dp))
                                                IconButton(
                                                    onClick = {
                                                        cart = cart.map {
                                                            if (it.product.id == line.product.id && it.orderType == line.orderType && it.tableNumber == line.tableNumber) {
                                                                it.copy(quantity = it.quantity + 1)
                                                            } else it
                                                        }
                                                    }
                                                ) {
                                                    Icon(Icons.Default.AddCircleOutline, "Increase", tint = MaterialTheme.colorScheme.primary)
                                                }
                                            }
                                        }
                                    )
                                    HorizontalDivider()
                                }
                            }

                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = Color(0xFFF8FAFC),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 12.dp)
                            ) {
                                Column(Modifier.padding(14.dp)) {
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text("Subtotal", color = Color.Gray)
                                        Text(currency.format(cartTotal), fontWeight = FontWeight.SemiBold)
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text("Total Amount", fontWeight = FontWeight.Bold, fontSize = 18.sp)
                                        Text(currency.format(cartTotal), fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = MaterialTheme.colorScheme.primary)
                                    }
                                }
                            }

                            Button(
                                onClick = {
                                    val saleId = "s-${System.currentTimeMillis()}"
                                    val prefix = shopName.take(4).uppercase().filter { it.isLetterOrDigit() }.ifBlank { "POS" }
                                    val billNo = "$prefix-${(1000..9999).random()}"
                                    val now = Date()
                                    val dateStr = SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()).format(now)
                                    val dateIso = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(now)
                                    val yearStr = SimpleDateFormat("yyyy", Locale.getDefault()).format(now)
                                    val monthStr = SimpleDateFormat("yyyy-MM", Locale.getDefault()).format(now)

                                    val itemsList = cart.map { line ->
                                        val unitPrice = if (line.orderType == "Takeaway") line.product.takeawayPrice else line.product.normalPrice
                                        PosSaleItem(
                                            name = line.product.name,
                                            code = line.product.code,
                                            category = line.product.category,
                                            quantity = line.quantity,
                                            unitPrice = unitPrice,
                                            lineTotal = unitPrice * line.quantity,
                                            orderType = line.orderType,
                                            tableNumber = line.tableNumber
                                        )
                                    }

                                    val newSale = PosSale(
                                        id = saleId,
                                        billNumber = billNo,
                                        dateStr = dateStr,
                                        dateIso = dateIso,
                                        yearStr = yearStr,
                                        monthStr = monthStr,
                                        timestamp = System.currentTimeMillis(),
                                        orderType = orderType,
                                        tableNumber = if (orderType == "Table") selectedTable else null,
                                        items = itemsList,
                                        subtotal = cartTotal,
                                        discount = 0.0,
                                        total = cartTotal,
                                        paymentMethod = "Cash",
                                        printedCopies = 1
                                    )
                                    saleToPrint = newSale
                                    isReprintAction = false
                                    copiesCount = 1
                                    checkoutPaymentMethod = "Cash"
                                    cashReceivedInput = ""
                                    showCopiesPromptDialog = true
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 12.dp)
                            ) {
                                Icon(Icons.Default.Print, null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("Checkout & Print Bill", fontWeight = FontWeight.Bold)
                            }
                        }
                    } else {
                        // Past Bills History View
                        OutlinedTextField(
                            value = orderSearchQuery,
                            onValueChange = { orderSearchQuery = it },
                            placeholder = { Text("Search by Bill No, Table or Item...") },
                            leadingIcon = { Icon(Icons.Default.Search, null) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 8.dp),
                            singleLine = true,
                            shape = RoundedCornerShape(10.dp)
                        )

                        val matchingSales = salesHistory.filter { s ->
                            s.billNumber.contains(orderSearchQuery, ignoreCase = true) ||
                                    (s.tableNumber != null && s.tableNumber.contains(orderSearchQuery, ignoreCase = true)) ||
                                    s.items.any { it.name.contains(orderSearchQuery, ignoreCase = true) }
                        }

                        if (matchingSales.isEmpty()) {
                            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                Text("No past bills found matching your search.", color = Color.Gray)
                            }
                        } else {
                            LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                items(matchingSales) { sale ->
                                    Card(
                                        shape = RoundedCornerShape(12.dp),
                                        colors = CardDefaults.cardColors(containerColor = Color.White),
                                        elevation = CardDefaults.cardElevation(1.dp),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(12.dp)) {
                                            Row(
                                                Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Column {
                                                    Text(sale.billNumber, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                                                    Text(sale.dateStr, fontSize = 11.sp, color = Color.Gray)
                                                }

                                                val (badgeBg, badgeColor, badgeText) = when (sale.orderType) {
                                                    "Table" -> Triple(Color(0xFFE0E7FF), Color(0xFF3730A3), "🪑 ${sale.tableNumber ?: "TABLE"} (DINING)")
                                                    "Dining" -> Triple(Color(0xFFDCFCE7), Color(0xFF15803D), "🍽️ DINING")
                                                    else -> Triple(Color(0xFFFEF3C7), Color(0xFFB45309), "🛍️ TAKEAWAY")
                                                }

                                                Surface(
                                                    shape = RoundedCornerShape(6.dp),
                                                    color = badgeBg
                                                ) {
                                                    Text(
                                                        badgeText,
                                                        Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                                        fontSize = 10.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = badgeColor
                                                    )
                                                }
                                            }

                                            Spacer(Modifier.height(6.dp))

                                            // Items Summary
                                            val summaryText = sale.items.joinToString(", ") { "${it.quantity}x ${it.name}" }
                                            Text(summaryText, fontSize = 12.sp, color = Color(0xFF334155), maxLines = 2)

                                            Spacer(Modifier.height(8.dp))
                                            HorizontalDivider(color = Color(0xFFF1F5F9))
                                            Spacer(Modifier.height(8.dp))

                                            Row(
                                                Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    currency.format(sale.total),
                                                    fontWeight = FontWeight.ExtraBold,
                                                    fontSize = 15.sp,
                                                    color = Color(0xFF17211D)
                                                )

                                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                    // View Details
                                                    OutlinedButton(
                                                        onClick = {
                                                            activeReceiptSale = sale
                                                            showReceiptDialog = true
                                                        },
                                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                                        shape = RoundedCornerShape(6.dp),
                                                        modifier = Modifier.height(34.dp)
                                                    ) {
                                                        Text("View", fontSize = 11.sp)
                                                    }

                                                    // Reprint Button with Copies Prompt
                                                    Button(
                                                        onClick = {
                                                            saleToPrint = sale
                                                            isReprintAction = true
                                                            copiesCount = 1
                                                            showCopiesPromptDialog = true
                                                        },
                                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                                        shape = RoundedCornerShape(6.dp),
                                                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF047857)),
                                                        modifier = Modifier.height(34.dp)
                                                    ) {
                                                        Icon(Icons.Default.Print, null, modifier = Modifier.size(14.dp))
                                                        Spacer(Modifier.width(4.dp))
                                                        Text("Reprint", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                                    }

                                                    // Delete Bill
                                                    IconButton(
                                                        onClick = {
                                                            val updated = salesHistory.filter { it.id != sale.id }
                                                            saveSalesHistory(updated)
                                                            Toast.makeText(context, "Deleted ${sale.billNumber}", Toast.LENGTH_SHORT).show()
                                                        },
                                                        modifier = Modifier.size(34.dp)
                                                    ) {
                                                        Icon(
                                                            Icons.Default.DeleteOutline, 
                                                            contentDescription = "Delete Bill", 
                                                            tint = Color(0xFFEF4444), 
                                                            modifier = Modifier.size(18.dp)
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // ==================== 3. PRODUCTS TAB (ADD, EDIT, DELETE) ====================
                "Products" -> {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "${products.size} Products in Catalogue",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(
                                onClick = {
                                    syncProductsWithServer(showFeedback = true)
                                },
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Sync Menu", fontSize = 12.sp)
                            }
                            if (products.isEmpty()) {
                                OutlinedButton(
                                    onClick = {
                                        saveProducts(SAMPLE_CAFE_PRODUCTS)
                                        Toast.makeText(context, "Restored 7 Nila Cafe items!", Toast.LENGTH_SHORT).show()
                                    },
                                    shape = RoundedCornerShape(8.dp)
                                ) {
                                    Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Load Nila Menu", fontSize = 12.sp)
                                }
                            }
                            Button(
                                onClick = {
                                    editingProduct = null
                                    showProductDialog = true
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF17211D)),
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Text("+ Add Product", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            }
                        }
                    }

                    Spacer(Modifier.height(12.dp))

                    LazyColumn(
                        Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(products) { prod ->
                            Card(
                                shape = RoundedCornerShape(12.dp),
                                colors = CardDefaults.cardColors(containerColor = Color.White),
                                elevation = CardDefaults.cardElevation(2.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    Modifier
                                        .padding(12.dp)
                                        .fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    val emoji = when (prod.category) {
                                        "Drinks" -> "☕"
                                        "Buns" -> "🥯"
                                        "Burgers" -> "🍔"
                                        "Sandwiches" -> "🥪"
                                        else -> "🍽️"
                                    }
                                    Text(emoji, fontSize = 28.sp, modifier = Modifier.padding(end = 12.dp))

                                    Column(Modifier.weight(1f)) {
                                        Text(prod.name, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                                        Text(
                                            "${prod.code} · ${prod.category} · Stock: ${prod.stock}",
                                            fontSize = 11.sp,
                                            color = Color.Gray
                                        )
                                        Spacer(Modifier.height(4.dp))
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Text(
                                                "Normal: ${currency.format(prod.normalPrice)}",
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = MaterialTheme.colorScheme.primary
                                            )
                                            Text(
                                                "Takeaway: ${currency.format(prod.takeawayPrice)}",
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = Color(0xFF047857)
                                            )
                                        }
                                    }

                                    Row {
                                        IconButton(
                                            onClick = {
                                                editingProduct = prod
                                                showProductDialog = true
                                            }
                                        ) {
                                            Icon(Icons.Default.Edit, "Edit", tint = Color(0xFF2563EB), modifier = Modifier.size(18.dp))
                                        }
                                        IconButton(
                                            onClick = {
                                                val remaining = products.filter { it.id != prod.id }
                                                saveProducts(remaining)
                                                Toast.makeText(context, "Deleted ${prod.name}", Toast.LENGTH_SHORT).show()
                                            }
                                        ) {
                                            Icon(Icons.Default.Delete, "Delete", tint = Color(0xFFDC2626), modifier = Modifier.size(18.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // ==================== 4. REPORTS TAB ====================
                "Reports" -> {
                    var reportType by remember { mutableStateOf("daily") }
                    val todayStr = remember { SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date()) }
                    val currentMonthStr = remember { SimpleDateFormat("yyyy-MM", Locale.getDefault()).format(Date()) }
                    val currentYearStr = remember { SimpleDateFormat("yyyy", Locale.getDefault()).format(Date()) }

                    var selectedDate by remember { mutableStateOf(todayStr) }
                    var selectedMonth by remember { mutableStateOf(currentMonthStr) }
                    var selectedYear by remember { mutableStateOf(currentYearStr) }
                    var customStartDate by remember { mutableStateOf(todayStr) }
                    var customEndDate by remember { mutableStateOf(todayStr) }

                    val filteredSales = salesHistory.filter { s ->
                        when (reportType) {
                            "daily" -> s.dateIso == selectedDate
                            "monthly" -> s.monthStr == selectedMonth
                            "yearly" -> s.yearStr == selectedYear
                            "custom" -> s.dateIso in customStartDate..customEndDate
                            else -> true
                        }
                    }

                    val totalRevenue = filteredSales.sumOf { it.total }
                    val totalBills = filteredSales.size
                    val avgOrder = if (totalBills > 0) totalRevenue / totalBills else 0.0

                    val periodLabel = when (reportType) {
                        "daily" -> "Daily: $selectedDate"
                        "monthly" -> "Monthly: $selectedMonth"
                        "yearly" -> "Yearly: $selectedYear"
                        else -> "Custom: $customStartDate to $customEndDate"
                    }

                    val itemMap = mutableMapOf<String, Triple<String, Double, Int>>()
                    filteredSales.forEach { sale ->
                        sale.items.forEach { item ->
                            val prev = itemMap[item.name]
                            if (prev == null) {
                                itemMap[item.name] = Triple(item.category, item.unitPrice, item.quantity)
                            } else {
                                itemMap[item.name] = Triple(prev.first, prev.second, prev.third + item.quantity)
                            }
                        }
                    }
                    val productList = itemMap.map { (name, trip) ->
                        val qty = trip.third
                        val revenue = qty * trip.second
                        Triple(name, trip.first, Pair(qty, revenue))
                    }.sortedByDescending { it.third.second }

                    val totalItemsSold = productList.sumOf { it.third.first }

                    Column(
                        Modifier
                            .weight(1f)
                            .verticalScroll(rememberScrollState())
                    ) {
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .background(Color(0xFFF1F5F9), RoundedCornerShape(8.dp))
                                .padding(4.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            listOf(
                                Pair("daily", "Daily"),
                                Pair("monthly", "Monthly"),
                                Pair("yearly", "Yearly"),
                                Pair("custom", "Custom")
                            ).forEach { (type, label) ->
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = if (reportType == type) Color(0xFF17211D) else Color.Transparent,
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { reportType = type }
                                ) {
                                    Text(
                                        label,
                                        Modifier.padding(vertical = 8.dp),
                                        textAlign = TextAlign.Center,
                                        color = if (reportType == type) Color.White else Color(0xFF475569),
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 11.sp
                                    )
                                }
                            }
                        }

                        Spacer(Modifier.height(10.dp))

                        Card(
                            shape = RoundedCornerShape(10.dp),
                            colors = CardDefaults.cardColors(containerColor = Color.White),
                            elevation = CardDefaults.cardElevation(1.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(Modifier.padding(12.dp)) {
                                Text("Filter: $periodLabel", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                Spacer(Modifier.height(6.dp))

                                when (reportType) {
                                    "daily" -> {
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            FilterChip(
                                                selected = selectedDate == todayStr,
                                                onClick = { selectedDate = todayStr },
                                                label = { Text("Today ($todayStr)", fontSize = 11.sp) }
                                            )
                                            val yesterdayStr = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault())
                                                .format(Date(System.currentTimeMillis() - 86400000))
                                            FilterChip(
                                                selected = selectedDate == yesterdayStr,
                                                onClick = { selectedDate = yesterdayStr },
                                                label = { Text("Yesterday", fontSize = 11.sp) }
                                            )
                                        }
                                    }
                                    "monthly" -> {
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            listOf("2026-11", "2026-10", "2026-09").forEach { m ->
                                                FilterChip(
                                                    selected = selectedMonth == m,
                                                    onClick = { selectedMonth = m },
                                                    label = { Text(m, fontSize = 11.sp) }
                                                )
                                            }
                                        }
                                    }
                                    "yearly" -> {
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            listOf("2026", "2025", "2024").forEach { yr ->
                                                FilterChip(
                                                    selected = selectedYear == yr,
                                                    onClick = { selectedYear = yr },
                                                    label = { Text(yr, fontSize = 11.sp) }
                                                )
                                            }
                                        }
                                    }
                                    "custom" -> {
                                        Text("Date Range: $customStartDate to $customEndDate", fontSize = 11.sp, color = Color.Gray)
                                    }
                                }
                            }
                        }

                        Spacer(Modifier.height(10.dp))

                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Card(
                                shape = RoundedCornerShape(10.dp),
                                colors = CardDefaults.cardColors(containerColor = Color.White),
                                elevation = CardDefaults.cardElevation(2.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Column(Modifier.padding(12.dp)) {
                                    Text("REVENUE", fontSize = 10.sp, color = Color.Gray, fontWeight = FontWeight.Bold)
                                    Text(currency.format(totalRevenue), fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = Color(0xFF047857))
                                }
                            }
                            Card(
                                shape = RoundedCornerShape(10.dp),
                                colors = CardDefaults.cardColors(containerColor = Color.White),
                                elevation = CardDefaults.cardElevation(2.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Column(Modifier.padding(12.dp)) {
                                    Text("BILLS", fontSize = 10.sp, color = Color.Gray, fontWeight = FontWeight.Bold)
                                    Text("$totalBills Bills", fontSize = 15.sp, fontWeight = FontWeight.ExtraBold)
                                }
                            }
                        }

                        Spacer(Modifier.height(8.dp))

                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Card(
                                shape = RoundedCornerShape(10.dp),
                                colors = CardDefaults.cardColors(containerColor = Color.White),
                                elevation = CardDefaults.cardElevation(2.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Column(Modifier.padding(12.dp)) {
                                    Text("ITEMS SOLD", fontSize = 10.sp, color = Color.Gray, fontWeight = FontWeight.Bold)
                                    Text("$totalItemsSold Items", fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = Color(0xFFD97706))
                                }
                            }
                            Card(
                                shape = RoundedCornerShape(10.dp),
                                colors = CardDefaults.cardColors(containerColor = Color.White),
                                elevation = CardDefaults.cardElevation(2.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Column(Modifier.padding(12.dp)) {
                                    Text("AVG BILL", fontSize = 10.sp, color = Color.Gray, fontWeight = FontWeight.Bold)
                                    Text(currency.format(avgOrder), fontSize = 15.sp, fontWeight = FontWeight.ExtraBold)
                                }
                            }
                        }

                        Spacer(Modifier.height(14.dp))

                        Button(
                            onClick = {
                                val pdfFile = generatePdfReport(
                                    context = context,
                                    reportTitle = reportType.replaceFirstChar { it.uppercase() },
                                    periodLabel = periodLabel,
                                    salesList = filteredSales,
                                    shopName = shopName,
                                    shopAddress = shopAddress,
                                    shopPhone = shopPhone
                                )
                                if (pdfFile != null && pdfFile.exists()) {
                                    Toast.makeText(context, "PDF Report saved to Downloads!", Toast.LENGTH_SHORT).show()
                                    openPdfFile(context, pdfFile)
                                } else {
                                    Toast.makeText(context, "Failed to create PDF report", Toast.LENGTH_SHORT).show()
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF047857)),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(46.dp)
                        ) {
                            Icon(Icons.Default.Download, null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Download PDF Report", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }

                        Spacer(Modifier.height(14.dp))

                        Text("Products Sold Breakdown", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Spacer(Modifier.height(6.dp))

                        if (productList.isEmpty()) {
                            Text("No product sales recorded in this period.", color = Color.Gray, fontSize = 12.sp)
                        } else {
                            productList.forEach { p ->
                                Card(
                                    shape = RoundedCornerShape(8.dp),
                                    colors = CardDefaults.cardColors(containerColor = Color.White),
                                    elevation = CardDefaults.cardElevation(1.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 3.dp)
                                ) {
                                    Row(
                                        Modifier
                                            .padding(10.dp)
                                            .fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column {
                                            Text(p.first, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                            Text(p.second, fontSize = 10.sp, color = Color.Gray)
                                        }
                                        Column(horizontalAlignment = Alignment.End) {
                                            Text("${p.third.first} sold", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = Color(0xFF0369A1))
                                            Text(currency.format(p.third.second), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = Color(0xFF047857))
                                        }
                                    }
                                }
                            }
                        }
                        Spacer(Modifier.height(20.dp))
                    }
                }

                // ==================== 5. SETTINGS TAB ====================
                "Settings" -> {
                    var settingsSubTab by remember { mutableStateOf("shop") }

                    Row(
                        Modifier
                            .fillMaxWidth()
                            .padding(bottom = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (settingsSubTab == "shop") Color(0xFF17211D) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { settingsSubTab = "shop" }
                        ) {
                            Text(
                                "Shop Details & Receipts",
                                Modifier.padding(vertical = 10.dp),
                                textAlign = TextAlign.Center,
                                color = if (settingsSubTab == "shop") Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (settingsSubTab == "security") Color(0xFF17211D) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { settingsSubTab = "security" }
                        ) {
                            Text(
                                "Password & Data",
                                Modifier.padding(vertical = 10.dp),
                                textAlign = TextAlign.Center,
                                color = if (settingsSubTab == "security") Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (settingsSubTab == "remote") Color(0xFF17211D) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { settingsSubTab = "remote" }
                        ) {
                            Text(
                                "Cloud Sync",
                                Modifier.padding(vertical = 10.dp),
                                textAlign = TextAlign.Center,
                                color = if (settingsSubTab == "remote") Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                    }

                    if (settingsSubTab == "shop") {
                        Column(
                            Modifier
                                .weight(1f)
                                .verticalScroll(rememberScrollState())
                        ) {
                            Text("Cafe & Receipt Profile", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(
                                "These details print on customer receipts and appear across the app.",
                                fontSize = 11.sp,
                                color = Color.Gray,
                                modifier = Modifier.padding(bottom = 12.dp)
                            )

                            OutlinedTextField(
                                value = shopName,
                                onValueChange = { shopName = it },
                                label = { Text("Shop Name") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Spacer(Modifier.height(8.dp))

                            OutlinedTextField(
                                value = shopAddress,
                                onValueChange = { shopAddress = it },
                                label = { Text("Address") },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(10.dp)
                            )
                            Spacer(Modifier.height(8.dp))

                            OutlinedTextField(
                                value = shopPhone,
                                onValueChange = { shopPhone = it },
                                label = { Text("Phone Number") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Spacer(Modifier.height(14.dp))

                            Button(
                                onClick = {
                                    prefs.edit()
                                        .putString("shop_name", shopName)
                                        .putString("shop_address", shopAddress)
                                        .putString("shop_phone", shopPhone)
                                        .apply()
                                    val updatedAccs = accountsList.map {
                                        if (it.username.equals(currentLoggedInUser, ignoreCase = true)) {
                                            it.copy(shopName = shopName, shopAddress = shopAddress, shopPhone = shopPhone)
                                        } else it
                                    }
                                    saveAccounts(updatedAccs)
                                    Toast.makeText(context, "Shop profile updated & saved to receipts!", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF17211D))
                            ) {
                                Text("Save Shop Details", fontWeight = FontWeight.Bold)
                            }

                            Spacer(Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = {
                                    isLoggedIn = false
                                    prefs.edit().putBoolean("is_logged_in", false).apply()
                                    Toast.makeText(context, "Logged out from POS", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Icon(Icons.Default.Logout, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Switch Account / Log Out")
                            }

                            Spacer(Modifier.height(18.dp))

                            // Live Receipt Preview
                            Text("Live Receipt Preview", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Spacer(Modifier.height(6.dp))
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = Color(0xFFFAFAFA),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFE2E8F0)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    Modifier
                                        .padding(14.dp)
                                        .fillMaxWidth(),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text(shopName.uppercase(), fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, fontFamily = FontFamily.Monospace)
                                    Text(shopAddress, fontSize = 10.sp, color = Color.DarkGray, fontFamily = FontFamily.Monospace, textAlign = TextAlign.Center)
                                    Text("Tel: $shopPhone", fontSize = 10.sp, color = Color.DarkGray, fontFamily = FontFamily.Monospace)
                                    Text("--------------------------------", fontFamily = FontFamily.Monospace, color = Color.Gray)
                                    Text("SAMPLE RECEIPT PREVIEW", fontSize = 9.sp, fontFamily = FontFamily.Monospace)
                                    Text("--------------------------------", fontFamily = FontFamily.Monospace, color = Color.Gray)
                                }
                            }
                        }
                    } else if (settingsSubTab == "security") {
                        var currentPwd by remember { mutableStateOf("") }
                        var newPwd by remember { mutableStateOf("") }
                        var confirmPwd by remember { mutableStateOf("") }

                        Column(
                            Modifier
                                .weight(1f)
                                .verticalScroll(rememberScrollState())
                        ) {
                            Text("Security & Password", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(
                                "Update login password for your cafe POS account.",
                                fontSize = 11.sp,
                                color = Color.Gray,
                                modifier = Modifier.padding(bottom = 12.dp)
                            )

                            OutlinedTextField(
                                value = currentPwd,
                                onValueChange = { currentPwd = it },
                                label = { Text("Current Password") },
                                visualTransformation = PasswordVisualTransformation(),
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Spacer(Modifier.height(8.dp))

                            OutlinedTextField(
                                value = newPwd,
                                onValueChange = { newPwd = it },
                                label = { Text("New Password") },
                                visualTransformation = PasswordVisualTransformation(),
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Spacer(Modifier.height(8.dp))

                            OutlinedTextField(
                                value = confirmPwd,
                                onValueChange = { confirmPwd = it },
                                label = { Text("Confirm New Password") },
                                visualTransformation = PasswordVisualTransformation(),
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Spacer(Modifier.height(14.dp))

                            Button(
                                onClick = {
                                    if (currentPwd != userPassword) {
                                        Toast.makeText(context, "Current password incorrect!", Toast.LENGTH_SHORT).show()
                                        return@Button
                                    }
                                    if (newPwd.length < 6) {
                                        Toast.makeText(context, "New password must be at least 6 characters!", Toast.LENGTH_SHORT).show()
                                        return@Button
                                    }
                                    if (newPwd != confirmPwd) {
                                        Toast.makeText(context, "New passwords do not match!", Toast.LENGTH_SHORT).show()
                                        return@Button
                                    }
                                    userPassword = newPwd
                                    prefs.edit().putString("user_password", newPwd).apply()
                                    val updatedAccs = accountsList.map {
                                        if (it.username.equals(currentLoggedInUser, ignoreCase = true)) {
                                            it.copy(password = newPwd)
                                        } else it
                                    }
                                    saveAccounts(updatedAccs)
                                    currentPwd = ""
                                    newPwd = ""
                                    confirmPwd = ""
                                    Toast.makeText(context, "Password updated successfully!", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF17211D))
                            ) {
                                Text("Update Login Password", fontWeight = FontWeight.Bold)
                            }

                            Spacer(Modifier.height(24.dp))
                            HorizontalDivider(color = Color(0xFFE2E8F0))
                            Spacer(Modifier.height(16.dp))

                            Text("Data & Bill Records", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = Color(0xFFDC2626))
                            Text(
                                "Permanently delete all past bill details and reset transaction history. Products and menu catalogue will remain intact.",
                                fontSize = 11.sp,
                                color = Color.Gray,
                                modifier = Modifier.padding(bottom = 12.dp)
                            )

                            var showClearHistoryConfirm by remember { mutableStateOf(false) }

                            Button(
                                onClick = { showClearHistoryConfirm = true },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626))
                            ) {
                                Icon(Icons.Default.DeleteOutline, contentDescription = null, tint = Color.White)
                                Spacer(Modifier.width(8.dp))
                                Text("Clear All Past Bills (${salesHistory.size} Records)", fontWeight = FontWeight.Bold, color = Color.White)
                            }

                            if (showClearHistoryConfirm) {
                                AlertDialog(
                                    onDismissRequest = { showClearHistoryConfirm = false },
                                    title = { Text("Delete All Bills?", fontWeight = FontWeight.Bold) },
                                    text = { Text("Are you sure you want to delete all past bills and reset sales history? This action cannot be undone.") },
                                    confirmButton = {
                                        Button(
                                            onClick = {
                                                saveSalesHistory(emptyList())
                                                showClearHistoryConfirm = false
                                                Toast.makeText(context, "All past bill records deleted!", Toast.LENGTH_SHORT).show()
                                            },
                                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626))
                                        ) {
                                            Text("Yes, Delete All", color = Color.White)
                                        }
                                    },
                                    dismissButton = {
                                        OutlinedButton(onClick = { showClearHistoryConfirm = false }) {
                                            Text("Cancel")
                                        }
                                    }
                                )
                            }
                        }
                    } else if (settingsSubTab == "remote") {
                        Column(
                            Modifier
                                .weight(1f)
                                .verticalScroll(rememberScrollState())
                        ) {
                            Text("Cloud & Remote Command Center", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(
                                "Allows the central admin to remotely wipe test bills or send instructions to this phone without reinstalling the APK.",
                                fontSize = 11.sp,
                                color = Color.Gray,
                                modifier = Modifier.padding(bottom = 12.dp)
                            )

                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = Color(0xFFF8FAFC),
                                border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
                                modifier = Modifier.fillMaxWidth().padding(bottom = 14.dp)
                            ) {
                                Column(Modifier.padding(14.dp)) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Default.CloudQueue, contentDescription = null, tint = Color(0xFF2563EB), modifier = Modifier.size(20.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text("Remote Sync Status", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                    }
                                    Spacer(Modifier.height(8.dp))
                                    Text("Registered Shop: $shopName", fontSize = 12.sp, fontWeight = FontWeight.Medium)
                                    val deviceId = remember { RemoteSyncEngine.getDeviceId(context) }
                                    Text("Device Hardware ID: $deviceId", fontSize = 11.sp, color = Color.DarkGray, fontFamily = FontFamily.Monospace)
                                    Spacer(Modifier.height(4.dp))
                                    Text("Polling Engine: Running (Every 12s)", fontSize = 11.sp, color = Color(0xFF16A34A), fontWeight = FontWeight.SemiBold)
                                }
                            }

                            OutlinedTextField(
                                value = cloudServerUrl,
                                onValueChange = {
                                    cloudServerUrl = it
                                    prefs.edit().putString("cloud_server_url", it).apply()
                                },
                                label = { Text("Cloud / Server API URL") },
                                placeholder = { Text("http://192.168.8.120:4000/api") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Text(
                                "Enter your PC's IP address on WiFi (e.g. http://192.168.8.120:4000/api) or production cloud URL.",
                                fontSize = 11.sp,
                                color = Color.Gray,
                                modifier = Modifier.padding(top = 4.dp, bottom = 12.dp)
                            )

                            Button(
                                onClick = { triggerRemoteSync() },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF17211D)),
                                enabled = !isSyncingRemote
                            ) {
                                if (isSyncingRemote) {
                                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                                    Spacer(Modifier.width(8.dp))
                                    Text("Checking Server Instructions...")
                                } else {
                                    Icon(Icons.Default.Sync, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text("Sync & Check Remote Instructions Now", fontWeight = FontWeight.Bold)
                                }
                            }

                            Spacer(Modifier.height(18.dp))

                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = Color(0xFFF0FDF4),
                                border = BorderStroke(1.dp, Color(0xFFBBF7D0)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(Modifier.padding(14.dp)) {
                                    Text("How Remote Wiping Works:", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = Color(0xFF166534))
                                    Spacer(Modifier.height(6.dp))
                                    Text(
                                        "1. Run on PC: node send_remote_command.js CLEAR_ALL_BILLS \"$shopName\"\n" +
                                        "2. The server queues the instruction.\n" +
                                        "3. Whenever this phone is connected, it automatically wipes the test bills without reinstalling!",
                                        fontSize = 11.sp,
                                        color = Color(0xFF14532D)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // ==================== CHECKOUT & PAYMENT SETTLEMENT DIALOG ====================
    if (showCopiesPromptDialog && saleToPrint != null) {
        val currentSale = saleToPrint!!
        AlertDialog(
            onDismissRequest = { showCopiesPromptDialog = false },
            title = {
                Text(
                    if (isReprintAction) "Reprint Bill Copies" else "Settle Payment & Print Bill",
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )
            },
            text = {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                ) {
                    val channelLabel = if (currentSale.orderType == "Table") "${currentSale.tableNumber ?: "Table"} · Dining Price" else currentSale.orderType
                    Text(
                        "Bill: ${currentSale.billNumber} ($channelLabel)",
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF1E3A8A),
                        fontSize = 12.sp
                    )
                    Spacer(Modifier.height(4.dp))
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Bill Total:", fontSize = 13.sp, color = Color.Gray, fontWeight = FontWeight.Medium)
                        Text(
                            currency.format(currentSale.total),
                            fontWeight = FontWeight.ExtraBold,
                            color = Color(0xFF047857),
                            fontSize = 18.sp
                        )
                    }

                    if (!isReprintAction) {
                        Spacer(Modifier.height(10.dp))
                        Text("Payment Method", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFF475569))
                        Spacer(Modifier.height(4.dp))
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf("Cash", "Card", "Online").forEach { method ->
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = if (checkoutPaymentMethod == method) Color(0xFF17211D) else Color(0xFFF1F5F9),
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { checkoutPaymentMethod = method }
                                ) {
                                    Text(
                                        method,
                                        Modifier.padding(vertical = 8.dp),
                                        textAlign = TextAlign.Center,
                                        color = if (checkoutPaymentMethod == method) Color.White else Color(0xFF334155),
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 11.sp
                                    )
                                }
                            }
                        }

                        if (checkoutPaymentMethod == "Cash") {
                            Spacer(Modifier.height(10.dp))
                            Text("Cash Received (வாடிக்கையாளர் தந்த தொகை):", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFF334155))
                            Spacer(Modifier.height(4.dp))

                            OutlinedTextField(
                                value = cashReceivedInput,
                                onValueChange = { input ->
                                    cashReceivedInput = input.filter { it.isDigit() || it == '.' }
                                },
                                placeholder = { Text("e.g. ${currentSale.total.toInt()} or 300") },
                                leadingIcon = { Text("Rs. ", fontWeight = FontWeight.Bold, fontSize = 12.sp, modifier = Modifier.padding(start = 10.dp)) },
                                trailingIcon = {
                                    if (cashReceivedInput.isNotEmpty()) {
                                        IconButton(onClick = { cashReceivedInput = "" }, modifier = Modifier.size(24.dp)) {
                                            Icon(Icons.Default.Clear, "Clear", modifier = Modifier.size(16.dp))
                                        }
                                    }
                                },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(8.dp)
                            )

                            // Quick Cash Suggestion Chips
                            val baseTotal = currentSale.total
                            val quickChips = remember(baseTotal) {
                                val list = mutableListOf<Double>()
                                list.add(baseTotal) // Exact
                                val nextRound = when {
                                    baseTotal < 500 -> (Math.ceil(baseTotal / 50.0) * 50.0)
                                    baseTotal < 1000 -> (Math.ceil(baseTotal / 100.0) * 100.0)
                                    else -> (Math.ceil(baseTotal / 500.0) * 500.0)
                                }
                                if (nextRound > baseTotal && !list.contains(nextRound)) list.add(nextRound)
                                listOf(500.0, 1000.0, 2000.0, 5000.0).forEach { note ->
                                    if (note > baseTotal && list.size < 4 && !list.contains(note)) list.add(note)
                                }
                                list.take(4)
                            }

                            Spacer(Modifier.height(6.dp))
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                quickChips.forEach { amt ->
                                    val isExact = amt == baseTotal
                                    val isSelected = cashReceivedInput == (if (amt % 1.0 == 0.0) amt.toInt().toString() else amt.toString())
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = if (isSelected) Color(0xFF047857) else Color(0xFFF1F5F9),
                                        border = BorderStroke(1.dp, Color(0xFFCBD5E1)),
                                        modifier = Modifier
                                            .weight(1f)
                                            .clickable {
                                                cashReceivedInput = if (amt % 1.0 == 0.0) amt.toInt().toString() else amt.toString()
                                            }
                                    ) {
                                        Text(
                                            if (isExact) "Exact" else "Rs. ${amt.toInt()}",
                                            Modifier.padding(vertical = 5.dp),
                                            textAlign = TextAlign.Center,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = if (isSelected) Color.White else Color(0xFF1E293B)
                                        )
                                    }
                                }
                            }

                            // Dynamic Live Change Due Card
                            val parsedReceived = cashReceivedInput.toDoubleOrNull() ?: currentSale.total
                            val changeDue = maxOf(0.0, parsedReceived - currentSale.total)
                            val isShort = parsedReceived < currentSale.total

                            Spacer(Modifier.height(10.dp))
                            Card(
                                shape = RoundedCornerShape(8.dp),
                                colors = CardDefaults.cardColors(
                                    containerColor = if (isShort) Color(0xFFFEF2F2) else Color(0xFFF0FDF4)
                                ),
                                border = BorderStroke(1.dp, if (isShort) Color(0xFFFCA5A5) else Color(0xFF86EFAC)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column {
                                        Text(
                                            if (isShort) "Remaining Due:" else "Change to Return (மீதி):",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = if (isShort) Color(0xFFDC2626) else Color(0xFF15803D)
                                        )
                                        Text(
                                            if (isShort) "Amount is less than total" else "Balance to give customer",
                                            fontSize = 9.sp,
                                            color = Color.Gray
                                        )
                                    }
                                    Text(
                                        currency.format(if (isShort) (currentSale.total - parsedReceived) else changeDue),
                                        fontWeight = FontWeight.ExtraBold,
                                        fontSize = 16.sp,
                                        color = if (isShort) Color(0xFFDC2626) else Color(0xFF15803D)
                                    )
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Text("Print Copies:", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color.Gray)
                    Spacer(Modifier.height(6.dp))

                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = if (copiesCount == 1) Color(0xFF047857) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { copiesCount = 1 }
                        ) {
                            Text(
                                "1 Copy (Customer)",
                                Modifier.padding(vertical = 8.dp),
                                textAlign = TextAlign.Center,
                                color = if (copiesCount == 1) Color.White else Color(0xFF334155),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = if (copiesCount == 2) Color(0xFF047857) else Color(0xFFF1F5F9),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { copiesCount = 2 }
                        ) {
                            Text(
                                "2 Copies (Kitchen + Cust)",
                                Modifier.padding(vertical = 8.dp),
                                textAlign = TextAlign.Center,
                                color = if (copiesCount == 2) Color.White else Color(0xFF334155),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        }
                    }
                }
            },
            confirmButton = {
                val parsedReceived = if (checkoutPaymentMethod == "Cash") {
                    if (cashReceivedInput.isNotBlank()) cashReceivedInput.toDoubleOrNull() ?: currentSale.total else currentSale.total
                } else {
                    currentSale.total
                }
                val calculatedChange = if (checkoutPaymentMethod == "Cash") maxOf(0.0, parsedReceived - currentSale.total) else 0.0

                Button(
                    onClick = {
                        val finalSale = currentSale.copy(
                            printedCopies = copiesCount,
                            paymentMethod = checkoutPaymentMethod,
                            amountReceived = parsedReceived,
                            changeDue = calculatedChange
                        )
                        if (!isReprintAction) {
                            val updated = listOf(finalSale) + salesHistory
                            saveSalesHistory(updated)
                            cart = emptyList()
                        }

                        // Automatically generate & save PDF Receipt and text receipt directly to phone Downloads
                        val generatedPdf = saveReceiptFile(context, finalSale, shopName, shopAddress, shopPhone, copiesCount)

                        showCopiesPromptDialog = false

                        // Automatically open generated PDF receipt immediately for printing/viewing
                        if (generatedPdf != null) {
                            try {
                                com.adksoftwares.nilacafe.util.ReceiptPdfGenerator.openPdf(context, generatedPdf)
                            } catch (e: Exception) {
                                activeReceiptSale = finalSale
                                showReceiptDialog = true
                            }
                        } else {
                            activeReceiptSale = finalSale
                            showReceiptDialog = true
                        }

                        val toastMsg = if (isReprintAction) {
                            "Reprinted $copiesCount copies of ${finalSale.billNumber}! Receipt PDF downloaded to Downloads."
                        } else {
                            "Sale Complete! Change: ${currency.format(calculatedChange)}. PDF downloaded."
                        }
                        Toast.makeText(context, toastMsg, Toast.LENGTH_LONG).show()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF047857))
                ) {
                    Icon(Icons.Default.Print, null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (isReprintAction) "Reprint Copies" else "Confirm & Print")
                }
            },
            dismissButton = {
                TextButton(onClick = { showCopiesPromptDialog = false }) {
                    Text("Cancel")
                }
            }
        )
    }

    // ==================== RECEIPT DIALOG (Samarakoon Agri Shop Format) ====================
    if (showReceiptDialog && activeReceiptSale != null) {
        val sale = activeReceiptSale!!
        val is80mm = receiptPaperSize == ReceiptPaperSize.ROLL_80MM

        AlertDialog(
            onDismissRequest = { showReceiptDialog = false },
            title = {
                Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        "Receipt · ${sale.billNumber}",
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp,
                        textAlign = TextAlign.Center
                    )
                    Spacer(Modifier.height(8.dp))
                    // Paper Size Switcher
                    Row(
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = if (is80mm) MaterialTheme.colorScheme.primary else Color(0xFFF1F5F9),
                            modifier = Modifier.clickable { receiptPaperSize = ReceiptPaperSize.ROLL_80MM }
                        ) {
                            Text(
                                "80mm Roll",
                                color = if (is80mm) Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = if (!is80mm) MaterialTheme.colorScheme.primary else Color(0xFFF1F5F9),
                            modifier = Modifier.clickable { receiptPaperSize = ReceiptPaperSize.ROLL_58MM }
                        ) {
                            Text(
                                "58mm Roll",
                                color = if (!is80mm) Color.White else Color(0xFF475569),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }
                }
            },
            text = {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Color.White,
                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFCBD5E1)),
                    shadowElevation = 2.dp,
                    modifier = Modifier
                        .fillMaxWidth(if (is80mm) 1f else 0.88f)
                        .heightIn(max = 440.dp)
                        .verticalScroll(rememberScrollState())
                ) {
                    Column(
                        Modifier
                            .padding(horizontal = if (is80mm) 16.dp else 10.dp, vertical = 12.dp)
                            .fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        // Success Badge
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = Color(0xFFDCFCE7),
                            modifier = Modifier.padding(bottom = 8.dp)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    Icons.Default.CheckCircle,
                                    contentDescription = null,
                                    tint = Color(0xFF15803D),
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(Modifier.width(4.dp))
                                Text(
                                    "SALE COMPLETED",
                                    color = Color(0xFF15803D),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp
                                )
                            }
                        }

                        // 1. SHOP HEADER
                        Text(
                            shopName.uppercase(),
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = if (is80mm) 15.sp else 13.sp,
                            fontFamily = FontFamily.Monospace,
                            textAlign = TextAlign.Center
                        )
                        Text(
                            shopAddress,
                            fontSize = if (is80mm) 10.sp else 8.5.sp,
                            color = Color(0xFF475569),
                            fontFamily = FontFamily.Monospace,
                            textAlign = TextAlign.Center
                        )
                        Text(
                            "Tel: $shopPhone",
                            fontSize = if (is80mm) 10.sp else 8.5.sp,
                            color = Color(0xFF475569),
                            fontFamily = FontFamily.Monospace,
                            textAlign = TextAlign.Center
                        )

                        Text(
                            "------------------------------------------",
                            fontFamily = FontFamily.Monospace,
                            color = Color(0xFF94A3B8),
                            maxLines = 1
                        )

                        // 2. RECEIPT META
                        Text(
                            "TAX INVOICE / RECEIPT",
                            fontWeight = FontWeight.Bold,
                            fontSize = if (is80mm) 11.sp else 9.5.sp,
                            fontFamily = FontFamily.Monospace,
                            letterSpacing = 0.5.sp
                        )
                        Spacer(Modifier.height(2.dp))
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Invoice:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF64748B))
                            Text(sale.billNumber, fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                        }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Date & Time:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF64748B))
                            Text(sale.dateStr, fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                        }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Cashier:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF64748B))
                            Text("Admin", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                        }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Customer:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF64748B))
                            Text("Cash Customer", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                        }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Payment Method:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF64748B))
                            Text(sale.paymentMethod.uppercase(), fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                        }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            val orderTypeLabel = when (sale.orderType) {
                                "Table" -> "DINING (Table ${sale.tableNumber ?: "1"})"
                                "Dining" -> "DINING"
                                else -> "TAKEAWAY"
                            }
                            Text("Order Type:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF64748B))
                            Text(orderTypeLabel, fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                        }

                        Text(
                            "------------------------------------------",
                            fontFamily = FontFamily.Monospace,
                            color = Color(0xFF94A3B8),
                            maxLines = 1
                        )

                        // 3. TABLE HEADER
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("ITEM", fontWeight = FontWeight.Bold, fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                            Text("TOTAL", fontWeight = FontWeight.Bold, fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                        }
                        Text(
                            "------------------------------------------",
                            fontFamily = FontFamily.Monospace,
                            color = Color(0xFF94A3B8),
                            maxLines = 1
                        )

                        // 4. ITEMS LIST
                        sale.items.forEach { line ->
                            Column(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
                                Text(
                                    line.name,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = if (is80mm) 10.5.sp else 9.5.sp,
                                    fontFamily = FontFamily.Monospace
                                )
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(
                                        "  ${line.quantity} x ${currency.format(line.unitPrice)}",
                                        fontSize = if (is80mm) 9.5.sp else 8.5.sp,
                                        color = Color(0xFF475569),
                                        fontFamily = FontFamily.Monospace
                                    )
                                    Text(
                                        currency.format(line.lineTotal),
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = if (is80mm) 10.5.sp else 9.5.sp,
                                        fontFamily = FontFamily.Monospace
                                    )
                                }
                            }
                        }

                        Text(
                            "------------------------------------------",
                            fontFamily = FontFamily.Monospace,
                            color = Color(0xFF94A3B8),
                            maxLines = 1
                        )

                        // 5. TOTALS BREAKDOWN
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Subtotal:", fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                            Text(currency.format(sale.subtotal), fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                        }
                        if (sale.discount > 0) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text("Total Discount:", fontSize = 10.sp, fontFamily = FontFamily.Monospace, color = Color(0xFFDC2626))
                                Text("-${currency.format(sale.discount)}", fontSize = 10.sp, fontFamily = FontFamily.Monospace, color = Color(0xFFDC2626))
                            }
                        }
                        Spacer(Modifier.height(2.dp))
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("GRAND TOTAL:", fontWeight = FontWeight.ExtraBold, fontSize = if (is80mm) 13.sp else 11.5.sp, fontFamily = FontFamily.Monospace)
                            Text(currency.format(sale.total), fontWeight = FontWeight.ExtraBold, fontSize = if (is80mm) 13.sp else 11.5.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.primary)
                        }
                        Spacer(Modifier.height(2.dp))
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Payment Method:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                            Text(sale.paymentMethod.uppercase(), fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                        }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Amount Received:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                            Text(currency.format(sale.amountReceived), fontSize = 9.5.sp, fontFamily = FontFamily.Monospace)
                        }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Change Due:", fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = Color(0xFF15803D))
                            Text(currency.format(sale.changeDue), fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = Color(0xFF15803D))
                        }

                        Text(
                            "------------------------------------------",
                            fontFamily = FontFamily.Monospace,
                            color = Color(0xFF94A3B8),
                            maxLines = 1
                        )

                        // 6. FOOTER
                        Text(
                            "Thank you for your purchase!",
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF1E293B),
                            fontFamily = FontFamily.Monospace,
                            textAlign = TextAlign.Center
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            "System by ADK Software Solutions",
                            fontSize = 8.sp,
                            color = Color(0xFF64748B),
                            fontFamily = FontFamily.Monospace,
                            textAlign = TextAlign.Center
                        )
                        Text(
                            "adksoftwares.com | contact@adksoftwares.com",
                            fontSize = 7.5.sp,
                            color = Color(0xFF64748B),
                            fontFamily = FontFamily.Monospace,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            },
            confirmButton = {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OutlinedButton(
                        onClick = {
                            try {
                                val pdfFile = ReceiptPdfGenerator.generateReceiptPdf(
                                    context = context,
                                    sale = sale,
                                    shopName = shopName,
                                    shopAddress = shopAddress,
                                    shopPhone = shopPhone,
                                    paperSize = receiptPaperSize
                                )
                                ReceiptPdfGenerator.openPdf(context, pdfFile)
                            } catch (e: Exception) {
                                Toast.makeText(context, "PDF Error: ${e.message}", Toast.LENGTH_SHORT).show()
                            }
                        },
                        modifier = Modifier.weight(1f),
                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 6.dp)
                    ) {
                        Icon(Icons.Default.PictureAsPdf, "PDF", modifier = Modifier.size(15.dp), tint = Color(0xFFDC2626))
                        Spacer(Modifier.width(3.dp))
                        Text("PDF", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }

                    OutlinedButton(
                        onClick = {
                            try {
                                val pdfFile = ReceiptPdfGenerator.generateReceiptPdf(
                                    context = context,
                                    sale = sale,
                                    shopName = shopName,
                                    shopAddress = shopAddress,
                                    shopPhone = shopPhone,
                                    paperSize = receiptPaperSize
                                )
                                ReceiptPdfGenerator.sharePdf(context, pdfFile)
                            } catch (e: Exception) {
                                Toast.makeText(context, "Share Error: ${e.message}", Toast.LENGTH_SHORT).show()
                            }
                        },
                        modifier = Modifier.weight(1f),
                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 6.dp)
                    ) {
                        Icon(Icons.Default.Share, "Share", modifier = Modifier.size(15.dp))
                        Spacer(Modifier.width(3.dp))
                        Text("Share", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }

                    Button(
                        onClick = { showReceiptDialog = false },
                        modifier = Modifier.weight(1.3f),
                        contentPadding = PaddingValues(horizontal = 6.dp, vertical = 6.dp)
                    ) {
                        Text("Done / Next", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        )
    }

    // ==================== ADD / EDIT PRODUCT DIALOG ====================
    if (showProductDialog) {
        var prodName by remember { mutableStateOf(editingProduct?.name ?: "") }
        var prodCode by remember { mutableStateOf(editingProduct?.code ?: "") }
        var prodCat by remember { mutableStateOf(editingProduct?.category ?: "Drinks") }
        var prodNormalPrice by remember { mutableStateOf(editingProduct?.normalPrice?.toString() ?: "") }
        var prodTakeawayPrice by remember { mutableStateOf(editingProduct?.takeawayPrice?.toString() ?: "") }
        var prodStock by remember { mutableStateOf(editingProduct?.stock?.toString() ?: "50") }

        AlertDialog(
            onDismissRequest = { showProductDialog = false },
            title = { Text(if (editingProduct == null) "Add New Product" else "Edit Product", fontWeight = FontWeight.Bold) },
            text = {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                ) {
                    OutlinedTextField(
                        value = prodName,
                        onValueChange = { prodName = it },
                        label = { Text("Product Name *") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = prodCode,
                        onValueChange = { prodCode = it },
                        label = { Text("Product Code") },
                        placeholder = { Text("e.g. TEA002") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))

                    Text("Category", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    val catOptions = listOf("Drinks", "Buns", "Burgers", "Sandwiches")
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        catOptions.forEach { cat ->
                            FilterChip(
                                selected = prodCat == cat,
                                onClick = { prodCat = cat },
                                label = { Text(cat, fontSize = 11.sp) }
                            )
                        }
                    }

                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = prodNormalPrice,
                        onValueChange = {
                            prodNormalPrice = it
                            if (prodTakeawayPrice.isBlank()) prodTakeawayPrice = it
                        },
                        label = { Text("Normal / Dining Price (LKR) *") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = prodTakeawayPrice,
                        onValueChange = { prodTakeawayPrice = it },
                        label = { Text("Takeaway Price (LKR)") },
                        placeholder = { Text("Defaults to normal price if empty") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = prodStock,
                        onValueChange = { prodStock = it },
                        label = { Text("Stock Quantity") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (prodName.isBlank() || prodNormalPrice.isBlank()) {
                            Toast.makeText(context, "Please enter Product Name and Price!", Toast.LENGTH_SHORT).show()
                            return@Button
                        }
                        val normal = prodNormalPrice.toDoubleOrNull() ?: 0.0
                        val takeaway = prodTakeawayPrice.toDoubleOrNull() ?: normal
                        val stock = prodStock.toIntOrNull() ?: 50
                        val code = if (prodCode.isNotBlank()) prodCode else "PRD${(100..999).random()}"

                        if (editingProduct != null) {
                            val updated = products.map {
                                if (it.id == editingProduct!!.id) {
                                    it.copy(
                                        name = prodName,
                                        code = code,
                                        category = prodCat,
                                        normalPrice = normal,
                                        takeawayPrice = takeaway,
                                        stock = stock
                                    )
                                } else it
                            }
                            saveProducts(updated)
                            Toast.makeText(context, "Updated $prodName", Toast.LENGTH_SHORT).show()
                        } else {
                            val newProd = PosProduct(
                                id = "p-${System.currentTimeMillis()}",
                                code = code,
                                name = prodName,
                                category = prodCat,
                                normalPrice = normal,
                                takeawayPrice = takeaway,
                                stock = stock
                            )
                            saveProducts(products + newProd)
                            Toast.makeText(context, "Added $prodName", Toast.LENGTH_SHORT).show()
                        }
                        showProductDialog = false
                    }
                ) {
                    Text(if (editingProduct == null) "Add Product" else "Save Changes")
                }
            },
            dismissButton = {
                TextButton(onClick = { showProductDialog = false }) {
                    Text("Cancel")
                }
            }
        )
    }
}
