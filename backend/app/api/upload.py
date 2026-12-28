from io import BytesIO
from pathlib import Path
from typing import Annotated

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse

from app.routers.auth import get_current_user

router = APIRouter(
    prefix="/data",
    tags=["Data Management"]
)

BASE_DIR = Path(__file__).resolve().parents[3]

DATA_DIR = BASE_DIR / "data"

RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
UPLOAD_DIR = DATA_DIR / "external"

ALLOWED_EXTENSIONS = {".csv", ".xlsx"}


# =====================================
# DATASET HELPERS
# =====================================

def get_dataset_path(dataset_id: str) -> Path:

    if "__" not in dataset_id:
        raise HTTPException(
            status_code=400,
            detail="Invalid dataset ID"
        )

    folder, filename = dataset_id.split("__", 1)

    directories = {
        "raw": RAW_DIR,
        "processed": PROCESSED_DIR,
        "external": UPLOAD_DIR
    }

    if folder not in directories:
        raise HTTPException(
            status_code=404,
            detail="Dataset folder not found"
        )

    safe_filename = Path(filename).name

    if safe_filename != filename:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename"
        )

    file_path = directories[folder] / safe_filename

    if file_path.suffix.lower() not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported dataset format"
        )

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    return file_path


def load_dataset(file_path: Path) -> pd.DataFrame:

    try:
        if file_path.suffix.lower() == ".csv":
            return pd.read_csv(file_path)

        if file_path.suffix.lower() == ".xlsx":
            return pd.read_excel(file_path)

    except (
        pd.errors.ParserError,
        pd.errors.EmptyDataError,
        UnicodeDecodeError,
        ValueError,
        OSError
    ) as error:
        raise HTTPException(
            status_code=400,
            detail="Unable to read dataset"
        ) from error

    raise HTTPException(
        status_code=400,
        detail="Unsupported dataset format"
    )


def create_dataset_id(folder: str, filename: str) -> str:
    return f"{folder}__{filename}"


# =====================================
# 1. DATASET LIST
# =====================================

@router.get("/datasets")
def get_datasets(
    current_user=Depends(get_current_user)
):

    datasets = []

    directories = {
        "raw": RAW_DIR,
        "processed": PROCESSED_DIR,
        "external": UPLOAD_DIR
    }

    for folder, directory in directories.items():

        if not directory.exists():
            continue

        for file_path in sorted(directory.iterdir()):

            if (
                not file_path.is_file()
                or file_path.suffix.lower() not in ALLOWED_EXTENSIONS
            ):
                continue

            try:
                if file_path.suffix.lower() == ".csv":

                    with file_path.open(
                        "r",
                        encoding="utf-8-sig",
                        errors="replace"
                    ) as file:
                        header = file.readline()

                    columns = len(
                        header.rstrip("\r\n").split(",")
                    )

                    datasets.append({
                        "dataset_id": create_dataset_id(
                            folder,
                            file_path.name
                        ),
                        "filename": file_path.name,
                        "category": folder,
                        "format": "csv",
                        "rows": None,
                        "columns": columns,
                        "size_bytes": file_path.stat().st_size
                    })

                else:
                    import openpyxl

                    workbook = openpyxl.load_workbook(
                        file_path,
                        read_only=True,
                        data_only=True
                    )

                    try:
                        worksheet = workbook.active
                        rows = worksheet.max_row or 0
                        columns = worksheet.max_column or 0
                    finally:
                        workbook.close()

                    datasets.append({
                        "dataset_id": create_dataset_id(
                            folder,
                            file_path.name
                        ),
                        "filename": file_path.name,
                        "category": folder,
                        "format": "xlsx",
                        "rows": max(rows - 1, 0),
                        "columns": columns,
                        "size_bytes": file_path.stat().st_size
                    })

            except Exception as error:
                print(
                    f"Unable to inspect {file_path.name}: {error}"
                )

    return {
        "total_datasets": len(datasets),
        "datasets": datasets
    }


# =====================================
# 2. DATASET PREVIEW
# =====================================

@router.get("/datasets/{dataset_id}/preview")
def preview_dataset(
    dataset_id: str,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user=Depends(get_current_user)
):

    file_path = get_dataset_path(dataset_id)

    df = load_dataset(file_path)

    preview = df.iloc[offset:offset + limit]

    preview = preview.astype(object).where(
        pd.notna(preview),
        None
    )

    return {
        "dataset_id": dataset_id,
        "filename": file_path.name,
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "limit": limit,
        "offset": offset,
        "columns": df.columns.tolist(),
        "data": preview.to_dict(orient="records")
    }


# =====================================
# 3. DATA QUALITY ANALYSIS
# =====================================

@router.get("/datasets/{dataset_id}/quality")
def analyze_dataset_quality(
    dataset_id: str,
    current_user=Depends(get_current_user)
):

    file_path = get_dataset_path(dataset_id)

    df = load_dataset(file_path)

    missing_values = df.isnull().sum()

    column_quality = []

    for column in df.columns:

        column_quality.append({
            "column": column,
            "data_type": str(df[column].dtype),
            "missing_values": int(missing_values[column]),
            "missing_percentage": round(
                float(missing_values[column] / len(df) * 100),
                2
            ) if len(df) else 0,
            "unique_values": int(df[column].nunique())
        })

    total_cells = len(df) * len(df.columns)

    total_missing = int(missing_values.sum())

    return {
        "dataset_id": dataset_id,
        "filename": file_path.name,
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "duplicate_rows": int(df.duplicated().sum()),
        "missing_values": total_missing,
        "missing_percentage": round(
            total_missing / total_cells * 100,
            2
        ) if total_cells else 0,
        "columns": column_quality
    }


# =====================================
# 4. DATASET DOWNLOAD
# =====================================

@router.get("/datasets/{dataset_id}/download")
def download_dataset(
    dataset_id: str,
    current_user=Depends(get_current_user)
):

    file_path = get_dataset_path(dataset_id)

    return FileResponse(
        path=file_path,
        filename=file_path.name,
        media_type="application/octet-stream"
    )


# =====================================
# 5. DATASET UPLOAD
# =====================================

@router.post("/upload")
async def upload_dataset(
    file: Annotated[UploadFile, File()],
    current_user=Depends(get_current_user)
):

    filename = file.filename or ""

    if not filename.lower().endswith(".csv"):

        raise HTTPException(
            status_code=400,
            detail="Only CSV files are allowed"
        )

    safe_filename = Path(filename).name

    if safe_filename != filename or safe_filename in {"", ".", ".."}:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename"
        )

    file_path = UPLOAD_DIR / safe_filename

    try:

        content = await file.read()

        if not content:

            raise HTTPException(
                status_code=400,
                detail="Uploaded file is empty"
            )

        df = pd.read_csv(
            BytesIO(content)
        )

        if df.empty:

            raise HTTPException(
                status_code=400,
                detail="CSV contains no data"
            )

        if file_path.exists():

            raise HTTPException(
                status_code=409,
                detail="A dataset with this filename already exists"
            )

        UPLOAD_DIR.mkdir(
            parents=True,
            exist_ok=True
        )

        df.to_csv(
            file_path,
            index=False
        )

        return {
            "message": "Dataset uploaded successfully",
            "dataset_id": create_dataset_id(
                "external",
                safe_filename
            ),
            "filename": safe_filename,
            "rows": len(df),
            "columns": df.columns.tolist()
        }

    except HTTPException:
        raise

    except (
        pd.errors.ParserError,
        pd.errors.EmptyDataError,
        UnicodeDecodeError
    ) as error:

        raise HTTPException(
            status_code=400,
            detail="Invalid CSV format"
        ) from error

    except OSError as error:

        raise HTTPException(
            status_code=500,
            detail="File processing error"
        ) from error

    finally:
        await file.close()
