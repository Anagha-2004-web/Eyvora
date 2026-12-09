package com.eyvora.product.service;

import com.eyvora.common.exception.ApiException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Stores dealer-uploaded try-on cutouts on the local filesystem.
 *
 * <p>The database keeps the public URL, not the bytes. Files are written under
 * {@code app.upload.dir} and served read-only at {@code /uploads/**} by
 * {@code WebConfig}. This is intentionally simple for the college demo; a real
 * deployment would use object storage.</p>
 */
@Service
public class UploadStorageService {

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "image/png", "image/jpeg", "image/webp");

    private final Path root;
    private final String publicBaseUrl;

    public UploadStorageService(@Value("${app.upload.dir:uploads}") String uploadDir,
                                @Value("${app.upload.public-base-url:http://localhost:8080}") String publicBaseUrl) {
        this.root = Paths.get(uploadDir).toAbsolutePath().normalize();
        this.publicBaseUrl = publicBaseUrl.endsWith("/")
                ? publicBaseUrl.substring(0, publicBaseUrl.length() - 1)
                : publicBaseUrl;
    }

    public UploadedAsset storeTryOn(Integer dealerId, Integer pid, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Choose a transparent PNG cut-out to upload.");
        }
        String contentType = file.getContentType() == null
                ? ""
                : file.getContentType().toLowerCase(Locale.ROOT);
        if (!ALLOWED_TYPES.contains(contentType)) {
            throw ApiException.badRequest("Only PNG, JPEG or WebP images can be uploaded.");
        }
        String extension = switch (contentType) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> "jpg";
        };
        String relative = "tryon/dealer-" + dealerId + "/pid-" + pid + "-"
                + UUID.randomUUID().toString().replace("-", "") + "." + extension;
        Path target = root.resolve(relative).normalize();
        if (!target.startsWith(root)) {
            throw ApiException.badRequest("Invalid upload path.");
        }
        try {
            Files.createDirectories(target.getParent());
            try (var in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Could not store the uploaded image.", e);
        }
        String url = publicBaseUrl + "/uploads/" + relative.replace('\\', '/');
        return new UploadedAsset(relative, url);
    }

    public record UploadedAsset(String relativePath, String publicUrl) {
    }
}
